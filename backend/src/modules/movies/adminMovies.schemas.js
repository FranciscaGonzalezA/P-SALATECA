import { createHash } from 'node:crypto';
import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).nullable().default(null);
const optionalInteger = (min, max) => z.number().int().min(min).max(max).nullable().default(null);
export const movieIdSchema = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const movieListSchema = z.object({
  search: z.string().trim().max(255).default(''),
  status: z.enum(['active', 'deleted', 'all']).default('active'),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
});
export const movieSchema = z
  .object({
    title: z.string().trim().min(1).max(255),
    originalTitle: optionalText(255),
    releaseYear: optionalInteger(1888, 2200),
    durationMinutes: optionalInteger(1, 1440),
    director: optionalText(255),
    synopsis: optionalText(16000),
    contentType: z.enum(['movie', 'activity']).default('movie'),
    tmdbId: optionalInteger(1, 4294967295),
    tmdbVoteAverage: z.number().min(0).max(10).nullable().default(null),
    tmdbVoteCount: optionalInteger(0, 4294967295),
    tmdbPopularity: z.number().min(0).max(99999999.9999).nullable().default(null),
  })
  .strict();

// Matches the XLSX import identity. Retained on edits so later imports still
// resolve the original record, including when it has been hidden by an admin.
export function movieCanonicalTitle(title) {
  const clean = title
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\s+/g, ' ');
  return (
    clean
      .normalize('NFD')
      .replace(/\p{Mark}/gu, '')
      .normalize('NFC')
      .toLocaleLowerCase('es-CL')
      .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
      .replace(/^-|-$/g, '') ||
    `unicode-${createHash('sha256').update(clean).digest('hex').slice(0, 24)}`
  );
}
