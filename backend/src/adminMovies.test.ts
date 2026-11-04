import express from 'express';
import { once } from 'node:events';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./config/env.js', () => ({ env: { FRONTEND_ORIGIN: 'http://localhost:5173' } }));
vi.mock('./db/pool.js', () => ({ databasePool: {} }));
import { createAdminMoviesRouter } from './modules/movies/adminMovies.routes.js';
import { movieCanonicalTitle, movieSchema } from './modules/movies/adminMovies.schemas.js';
import { MysqlAdminMoviesRepository } from './modules/movies/mysqlAdminMoviesRepository.js';
import { MysqlCatalogRepository } from './modules/catalog/mysqlCatalogRepository.js';
import { MysqlIngestionRepository } from './modules/ingestion/mysqlIngestionRepository.js';
import { parseExcelScreenings } from './modules/ingestion/excelScreeningsParser.js';
import ExcelJS from 'exceljs';

const headers = {
  Cookie: 'salateca_session=admin',
  Origin: 'http://localhost:5173',
  'Content-Type': 'application/json',
};
async function withServer(repository: object, run: (base: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use(
    createAdminMoviesRouter(
      { findUserByToken: async (token: string) => ({ role: token }) },
      repository,
    ),
  );
  const server = app.listen(0, '127.0.0.1');
  try {
    if (!server.listening) await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No server address');
    await run(`http://127.0.0.1:${address.port}/admin/movies`);
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
}

describe('Administrative movie routes', () => {
  it('protects every operation with session, role and trusted origin', async () => {
    const repository = { list: vi.fn(), create: vi.fn(), update: vi.fn(), setDeleted: vi.fn() };
    await withServer(repository, async (base) => {
      for (const [method, path] of [
        ['GET', ''],
        ['POST', ''],
        ['PUT', '/1'],
        ['DELETE', '/1'],
        ['POST', '/1/restore'],
      ]) {
        expect((await fetch(base + path, { method })).status).toBe(401);
        expect(
          (
            await fetch(base + path, {
              method,
              headers: { ...headers, Cookie: 'salateca_session=user' },
            })
          ).status,
        ).toBe(403);
        expect(
          (
            await fetch(base + path, {
              method,
              headers: { ...headers, Origin: 'https://other.example' },
            })
          ).status,
        ).toBe(403);
      }
    });
    Object.values(repository).forEach((method) => expect(method).not.toHaveBeenCalled());
  });

  it('lists, creates, edits, hides and restores using validated inputs', async () => {
    const movie = { id: 1, ...movieSchema.parse({ title: 'Una película' }), isDeleted: 0 };
    const repository = {
      list: vi.fn(async () => ({ items: [movie], total: 1 })),
      create: vi.fn(async (data) => ({ ...movie, ...data })),
      update: vi.fn(async (id, data) => (id === 1 ? { ...movie, ...data } : null)),
      setDeleted: vi.fn(async (id, deleted) =>
        id === 1 ? { ...movie, isDeleted: Number(deleted) } : null,
      ),
    };
    await withServer(repository, async (base) => {
      expect(
        (await fetch(`${base}?search=película&status=deleted&page=2`, { headers })).status,
      ).toBe(200);
      expect(repository.list).toHaveBeenCalledWith({
        search: 'película',
        status: 'deleted',
        page: 2,
      });
      const created = await fetch(base, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title: '  Una película  ' }),
      });
      expect(created.status).toBe(201);
      expect((await created.json()).data.title).toBe('Una película');
      const edited = await fetch(`${base}/1`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ title: 'Título corregido', durationMinutes: 90 }),
      });
      expect((await edited.json()).data).toMatchObject({
        title: 'Título corregido',
        durationMinutes: 90,
      });
      const hidden = await fetch(`${base}/1`, { method: 'DELETE', headers });
      expect((await hidden.json()).data.isDeleted).toBe(1);
      const restored = await fetch(`${base}/1/restore`, { method: 'POST', headers });
      expect((await restored.json()).data.isDeleted).toBe(0);
      for (const [method, path] of [
        ['PUT', '/999'],
        ['DELETE', '/999'],
        ['POST', '/999/restore'],
      ]) {
        expect(
          (
            await fetch(base + path, {
              method,
              headers,
              body: JSON.stringify({ title: 'missing' }),
            })
          ).status,
        ).toBe(404);
      }
    });
  });

  it('rejects invalid inputs and translates database uniqueness conflicts', async () => {
    const duplicate = () => {
      throw Object.assign(new Error('private database detail'), { code: 'ER_DUP_ENTRY' });
    };
    const repository = {
      create: vi.fn(duplicate),
      update: vi.fn(duplicate),
      list: vi.fn(),
      setDeleted: vi.fn(),
    };
    await withServer(repository, async (base) => {
      for (const payload of [
        {},
        { title: ' ' },
        { title: 'a'.repeat(256) },
        { title: 'a', releaseYear: 1800 },
        { title: 'a', durationMinutes: 0 },
        { title: 'a', tmdbId: -1 },
        { title: 'a', tmdbVoteAverage: 11 },
        { title: 'a', isDeleted: true },
        { title: 'a', synopsis: 'x'.repeat(16001) },
      ]) {
        expect(
          (await fetch(base, { method: 'POST', headers, body: JSON.stringify(payload) })).status,
        ).toBe(400);
      }
      expect((await fetch(`${base}?page=0`, { headers })).status).toBe(400);
      expect((await fetch(`${base}?status=wrong`, { headers })).status).toBe(400);
      expect((await fetch(`${base}/bad-id`, { method: 'DELETE', headers })).status).toBe(400);
      expect(repository.create).not.toHaveBeenCalled();
      for (const [method, path] of [
        ['POST', ''],
        ['PUT', '/1'],
      ]) {
        const response = await fetch(base + path, {
          method,
          headers,
          body: JSON.stringify({ title: 'Duplicada' }),
        });
        expect(response.status).toBe(409);
        expect((await response.json()).error.code).toBe('duplicate_movie');
      }
    });
  });
});

describe('Movie persistence and import compatibility (isolated SQL adapters)', () => {
  it('creates only a movie, preserves its import key on edits and only toggles visibility', async () => {
    const execute = vi.fn(async (sql: string) =>
      sql.startsWith('SELECT') ? [[{ id: 7 }]] : [{ insertId: 7 }],
    );
    const repository = new MysqlAdminMoviesRepository({ execute });
    const movie = movieSchema.parse({ title: "L'été", releaseYear: 2026 });
    await repository.create(movie);
    expect(execute.mock.calls[0][0]).toContain('INSERT INTO movies');
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO movies'),
      expect.arrayContaining(["L'été", 'l-ete']),
    );
    execute.mockClear();
    await repository.update(7, { ...movie, title: 'Nuevo título' });
    expect(execute.mock.calls[0][0]).not.toMatch(/canonical_title|is_deleted/);
    await repository.setDeleted(7, true);
    await repository.setDeleted(7, false);
    expect(execute).toHaveBeenCalledWith('UPDATE movies SET is_deleted = ? WHERE id = ?', [1, 7]);
    expect(execute).toHaveBeenCalledWith('UPDATE movies SET is_deleted = ? WHERE id = ?', [0, 7]);
    expect(
      execute.mock.calls.every(
        ([sql]) => !/DELETE FROM|INSERT INTO screenings|UPDATE screenings/.test(sql),
      ),
    ).toBe(true);
  });

  it('parameterizes search and supports deleted records and pagination', async () => {
    const execute = vi.fn(async (sql: string) =>
      sql.includes('COUNT(*)') ? [[{ total: 26 }]] : [[]],
    );
    const repository = new MysqlAdminMoviesRepository({ execute });
    const search = "' OR 1=1 --";
    const result = await repository.list({ search, status: 'deleted', page: 2 });
    expect(result).toMatchObject({ total: 26, page: 2, pageSize: 25 });
    expect(execute).toHaveBeenLastCalledWith(expect.stringContaining('is_deleted = ?'), [
      search,
      search,
      search,
      1,
      '25',
    ]);
    expect(execute.mock.calls.every(([sql]) => !sql.includes(search))).toBe(true);
  });

  it('excludes deleted movies in every public movie query, including total and detail', async () => {
    const execute = vi.fn(async (sql: string) => {
      expect(sql).toContain('m.is_deleted = FALSE');
      if (sql.includes('COUNT(DISTINCT')) return [[{ total: 1 }]];
      if (sql.includes('SELECT m.id')) return [[{ id: 7 }]];
      return [[]];
    });
    const catalog = new MysqlCatalogRepository({ execute } as never);
    expect(await catalog.listCatalog({ page: 1, pageSize: 12, sort: 'upcoming' })).toEqual({
      items: [],
      total: 1,
    });
    expect(await catalog.findMovie(7)).toBeNull();
    expect(await catalog.listMovieScreenings(7)).toEqual([]);
    expect(execute).toHaveBeenCalledTimes(5);
  });

  it('reimports an XLSX movie with the same identity without restoring it or losing relationships', async () => {
    const book = new ExcelJS.Workbook();
    book.addWorksheet('Cartelera').addRows([
      ['Fecha parseada', 'Fecha texto', 'Pelicula', 'Sala', 'URL'],
      ['2026-11-20 19:00', '', 'Una película', 'Sala', 'https://cine.example'],
    ]);
    const [candidate] = await parseExcelScreenings(Buffer.from(await book.xlsx.writeBuffer()));
    const movie = {
      id: 7,
      title: 'Una película',
      isDeleted: 1,
      key: movieCanonicalTitle('Una película'),
    };
    const relations = { genres: [1, 2], assets: [3], screeningIds: [9] };
    const before = structuredClone(relations);
    const connection = {
      beginTransaction: vi.fn(),
      commit: vi.fn(),
      rollback: vi.fn(),
      release: vi.fn(),
      execute: vi.fn(async (query: string, params: unknown[] = []) => {
        const sql = query.replace(/\s+/g, ' ').trim();
        if (sql.startsWith('SELECT id FROM movies')) {
          expect(params).toEqual([movie.key]);
          expect(sql).not.toContain('is_deleted');
          return [[{ id: movie.id }]];
        }
        if (sql.startsWith('UPDATE movies')) {
          expect(sql).toBe('UPDATE movies SET title = ? WHERE id = ?');
          movie.title = String(params[0]);
          return [{ affectedRows: 1 }];
        }
        if (sql.startsWith('INSERT INTO venues')) return [{ insertId: 1 }];
        if (sql.startsWith('SELECT * FROM screenings')) return [[]];
        if (sql.startsWith('INSERT INTO screenings')) {
          expect(params[0]).toBe(movie.id);
          return [{ insertId: 10 }];
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      }),
    };
    const ingestion = new MysqlIngestionRepository({
      getConnection: async () => connection,
    } as never);
    const result = await ingestion.withTransaction((transaction) =>
      transaction.publishScreening(1, 1, candidate!.normalizedPayload as never),
    );
    expect(result).toBe('inserted');
    expect(movie.isDeleted).toBe(1);
    expect(relations).toEqual(before);
    expect(connection.commit).toHaveBeenCalledOnce();
  });
});
