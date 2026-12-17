import { env } from '../../config/env.js';
import nodemailer from 'nodemailer';
const resetSubject = 'Restablece tu contraseña de Salateca';
export class ResendPasswordResetMailer {
  async send(request) {
    const resetUrl = new URL('/admin/restablecer', env.FRONTEND_ORIGIN);
    resetUrl.searchParams.set('token', request.token);
    const message = {
      from: env.PASSWORD_RESET_FROM_EMAIL || env.SMTP_USER,
      to: [request.email],
      subject: resetSubject,
      text: `Solicitaste restablecer tu contraseña de Salateca. Abre este enlace antes de ${request.expiresAt.toISOString()}: ${resetUrl}\n\nSi no hiciste esta solicitud, puedes ignorar este mensaje.`,
      html: `<p>Solicitaste restablecer tu contraseña de Salateca.</p><p><a href="${resetUrl}">Crear una nueva contraseña</a></p><p>El enlace vence en ${env.PASSWORD_RESET_TOKEN_MINUTES} minutos. Si no hiciste esta solicitud, puedes ignorar este mensaje.</p>`,
    };
    if (env.SMTP_HOST) {
      if (!env.SMTP_USER || !env.SMTP_PASSWORD) {
        throw new Error(
          'El correo de recuperación no está configurado: faltan SMTP_USER o SMTP_PASSWORD.',
        );
      }
      const transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        requireTLS: true,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      try {
        const result = await transport.sendMail(message);
        if (!result.accepted?.length || result.rejected?.length) {
          throw new Error('El servidor SMTP no aceptó el destinatario.');
        }
      } finally {
        transport.close();
      }
      return;
    }
    if (!env.RESEND_API_KEY || !env.PASSWORD_RESET_FROM_EMAIL) {
      throw new Error(
        'El correo de recuperación no está configurado: faltan RESEND_API_KEY o PASSWORD_RESET_FROM_EMAIL.',
      );
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      });
      if (!response.ok) {
        throw new Error(`Resend rechazó el correo de recuperación (${response.status}).`);
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}
