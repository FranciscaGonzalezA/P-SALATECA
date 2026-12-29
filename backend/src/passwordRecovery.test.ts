import express from 'express';
import { once } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./config/env.js', () => ({
  env: {
    NODE_ENV: 'development',
    FRONTEND_ORIGIN: 'https://example.com',
    RESEND_API_KEY: '',
    PASSWORD_RESET_FROM_EMAIL: '',
    PASSWORD_RESET_TOKEN_MINUTES: 30,
  },
}));
vi.mock('./db/pool.js', () => ({ databasePool: {} }));
vi.mock('nodemailer', () => ({ default: { createTransport: vi.fn() } }));
import nodemailer from 'nodemailer';
import { env } from './config/env.js';
import { ResendPasswordResetMailer } from './modules/auth/passwordResetMailer.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';

const reset = {
  email: 'admin@example.com',
  token: 'a'.repeat(43),
  expiresAt: new Date('2026-11-05T12:00:00Z'),
};
afterEach(() => {
  env.SMTP_HOST = undefined;
  env.SMTP_USER = undefined;
  env.SMTP_PASSWORD = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Hosting SMTP recovery', () => {
  it.each([465, 587])('sends securely on port %s without using Resend', async (port) => {
    Object.assign(env, {
      SMTP_HOST: 'mail.example.com',
      SMTP_PORT: port,
      SMTP_USER: 'sender@example.com',
      SMTP_PASSWORD: 'test-only',
      PASSWORD_RESET_FROM_EMAIL: '',
    });
    const transport = {
      sendMail: vi.fn().mockResolvedValue({ accepted: [reset.email], rejected: [] }),
      close: vi.fn(),
    };
    vi.mocked(nodemailer.createTransport).mockReturnValue(transport as never);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await new ResendPasswordResetMailer().send(reset);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'mail.example.com',
        port,
        secure: port === 465,
        requireTLS: true,
        auth: { user: 'sender@example.com', pass: 'test-only' },
      }),
    );
    expect(transport.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'sender@example.com',
        to: [reset.email],
        text: expect.stringContaining(`/admin/restablecer?token=${reset.token}`),
      }),
    );
    expect(transport.close).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects incomplete SMTP configuration', async () => {
    env.SMTP_HOST = 'mail.example.com';
    await expect(new ResendPasswordResetMailer().send(reset)).rejects.toThrow('SMTP_USER');
  });

  it.each(['rejected', 'authentication', 'timeout'])(
    'propagates %s so the route removes the token',
    async (failure) => {
      Object.assign(env, {
        SMTP_HOST: 'mail.example.com',
        SMTP_PORT: 465,
        SMTP_USER: 'sender@example.com',
        SMTP_PASSWORD: 'test-only',
      });
      const transport = { sendMail: vi.fn(), close: vi.fn() };
      if (failure === 'rejected')
        transport.sendMail.mockResolvedValue({ accepted: [], rejected: [reset.email] });
      else transport.sendMail.mockRejectedValue(new Error(failure));
      vi.mocked(nodemailer.createTransport).mockReturnValue(transport as never);
      await expect(new ResendPasswordResetMailer().send(reset)).rejects.toThrow();
      expect(transport.close).toHaveBeenCalledOnce();
    },
  );
});

describe('Password recovery mail', () => {
  it.each(['development', 'production'] as const)(
    'rejects missing configuration in %s without logging a token',
    async (mode) => {
      env.NODE_ENV = mode;
      env.RESEND_API_KEY = '';
      env.PASSWORD_RESET_FROM_EMAIL = '';
      const fetchMock = vi.fn();
      const log = vi.spyOn(console, 'info').mockImplementation(() => {});
      vi.stubGlobal('fetch', fetchMock);
      await expect(new ResendPasswordResetMailer().send(reset)).rejects.toThrow(
        'no está configurado',
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(log).not.toHaveBeenCalled();
    },
  );

  it.each([202, 403, 429, 500])('handles provider status %s', async (status) => {
    env.RESEND_API_KEY = 'test-key';
    env.PASSWORD_RESET_FROM_EMAIL = 'Salateca <mail@example.com>';
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status }));
    vi.stubGlobal('fetch', fetchMock);
    const sending = new ResendPasswordResetMailer().send(reset);
    if (status === 202) await expect(sending).resolves.toBeUndefined();
    else await expect(sending).rejects.toThrow(String(status));
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(JSON.parse(options.body)).toMatchObject({
      to: [reset.email],
      from: env.PASSWORD_RESET_FROM_EMAIL,
    });
    expect(JSON.parse(options.body).text).toContain(
      `https://example.com/admin/restablecer?token=${reset.token}`,
    );
  });
});

describe('Password recovery route', () => {
  it.each(['admin', 'unknown', 'delivery-failed'])(
    'handles %s and cleans up failed delivery tokens',
    async (scenario) => {
      const repository = {
        findUserByEmail: vi
          .fn()
          .mockResolvedValue(
            scenario === 'unknown' ? null : { id: 1, role: 'admin', email: reset.email },
          ),
        savePasswordResetToken: vi.fn(),
        deletePasswordResetToken: vi.fn(),
      };
      const mailer = { send: vi.fn().mockResolvedValue(undefined) };
      if (scenario === 'delivery-failed')
        mailer.send.mockRejectedValue(new Error('Mail unavailable'));
      const app = express();
      app.use(express.json());
      app.use(createAuthRouter(new AuthService(repository as never, 8, 30), mailer));
      app.use(
        (
          _error: Error,
          _req: express.Request,
          res: express.Response,
          _next: express.NextFunction,
        ) => {
          void _next;
          res.status(500).json({ error: 'Delivery failed' });
        },
      );
      const server = app.listen(0, '127.0.0.1');
      try {
        if (!server.listening) await once(server, 'listening');
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('Missing address');
        const response = await fetch(`http://127.0.0.1:${address.port}/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: env.FRONTEND_ORIGIN },
          body: JSON.stringify({ email: reset.email }),
        });
        expect(response.status).toBe(scenario === 'delivery-failed' ? 500 : 202);
        expect(mailer.send).toHaveBeenCalledTimes(scenario === 'unknown' ? 0 : 1);
        expect(repository.deletePasswordResetToken).toHaveBeenCalledTimes(
          scenario === 'delivery-failed' ? 1 : 0,
        );
        if (scenario !== 'unknown') {
          const tokenHash = repository.savePasswordResetToken.mock.calls[0]![0];
          expect(tokenHash).toMatch(/^[a-f0-9]{64}$/);
          if (scenario === 'delivery-failed')
            expect(repository.deletePasswordResetToken).toHaveBeenCalledWith(tokenHash);
        }
      } finally {
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections();
        });
      }
    },
  );
});
