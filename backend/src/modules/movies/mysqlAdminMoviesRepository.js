import { databasePool } from '../../db/pool.js';
import { movieCanonicalTitle } from './adminMovies.schemas.js';

const columns = `id, title, canonical_title AS canonicalTitle, original_title AS originalTitle,
  release_year AS releaseYear, duration_minutes AS durationMinutes, director, synopsis,
  content_type AS contentType, tmdb_id AS tmdbId,
  CAST(tmdb_vote_average AS DOUBLE) AS tmdbVoteAverage, tmdb_vote_count AS tmdbVoteCount,
  CAST(tmdb_popularity AS DOUBLE) AS tmdbPopularity,
  metadata_source AS metadataSource, metadata_synced_at AS metadataSyncedAt,
  created_at AS createdAt, updated_at AS updatedAt, is_deleted AS isDeleted`;
const editableColumns = [
  'title',
  'original_title',
  'release_year',
  'duration_minutes',
  'director',
  'synopsis',
  'content_type',
  'tmdb_id',
  'tmdb_vote_average',
  'tmdb_vote_count',
  'tmdb_popularity',
];
const values = (movie) => [
  movie.title,
  movie.originalTitle,
  movie.releaseYear,
  movie.durationMinutes,
  movie.director,
  movie.synopsis,
  movie.contentType,
  movie.tmdbId,
  movie.tmdbVoteAverage,
  movie.tmdbVoteCount,
  movie.tmdbPopularity,
];

export class MysqlAdminMoviesRepository {
  constructor(pool = databasePool) {
    this.pool = pool;
  }

  async list({ search, status, page }) {
    const where = [
      "(title LIKE CONCAT('%', ?, '%') OR original_title LIKE CONCAT('%', ?, '%') OR director LIKE CONCAT('%', ?, '%'))",
    ];
    const params = [search, search, search];
    if (status !== 'all') {
      where.push('is_deleted = ?');
      params.push(status === 'deleted' ? 1 : 0);
    }
    const [counts] = await this.pool.execute(
      `SELECT COUNT(*) AS total FROM movies WHERE ${where.join(' AND ')}`,
      params,
    );
    const [rows] = await this.pool.execute(
      `SELECT ${columns} FROM movies WHERE ${where.join(' AND ')} ORDER BY title, id LIMIT 25 OFFSET ?`,
      [...params, String((page - 1) * 25)],
    );
    return { items: rows, total: Number(counts[0].total), page, pageSize: 25 };
  }

  async find(id) {
    const [rows] = await this.pool.execute(`SELECT ${columns} FROM movies WHERE id = ?`, [id]);
    return rows[0] ?? null;
  }

  async create(movie) {
    const [result] = await this.pool.execute(
      `INSERT INTO movies (${editableColumns.join(', ')}, canonical_title) VALUES (${Array(12).fill('?').join(', ')})`,
      [...values(movie), movieCanonicalTitle(movie.title)],
    );
    return this.find(result.insertId);
  }

  async update(id, movie) {
    await this.pool.execute(
      `UPDATE movies SET ${editableColumns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
      [...values(movie), id],
    );
    return this.find(id);
  }

  async setDeleted(id, deleted) {
    await this.pool.execute('UPDATE movies SET is_deleted = ? WHERE id = ?', [deleted ? 1 : 0, id]);
    return this.find(id);
  }
}
