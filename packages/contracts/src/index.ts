export interface ApiResponse<T> {
  data: T;
}

export interface PaginatedApiResponse<T> extends ApiResponse<T> {
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    elapsedMs: number;
  };
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string[]> | undefined;
  };
}

export interface GenreDto {
  id: number;
  name: string;
  slug: string;
}

export interface VenueDto {
  id: number;
  name: string;
  slug: string;
  address: string | null;
  municipality: string | null;
  websiteUrl: string | null;
}

export interface SourceDto {
  id: number;
  name: string;
  type: 'website' | 'calendar' | 'social_media' | 'manual' | 'api';
  url: string;
  lastSuccessfulSyncAt: string | null;
}

export interface ScreeningDto {
  id: number;
  date: string;
  time: string;
  startsAt: string;
  language: string | null;
  format: string | null;
  officialUrl: string;
  capturedAt: string;
  venue: VenueDto;
  source: SourceDto;
}

export interface MovieSummaryDto {
  tmdbRating?: number | null;
  tmdbVoteCount?: number | null;
  tmdbPopularity?: number | null;
  id: number;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  durationMinutes: number | null;
  director: string | null;
  synopsis: string | null;
  posterUrl: string | null;
  genres: GenreDto[];
  screenings: ScreeningDto[];
}

export interface MovieDetailDto extends MovieSummaryDto {
  updatedAt: string;
}

export interface PostSummaryDto {
  id: number;
  title: string;
  imageUrl: string | null;
  keywords: string[];
}

export interface PostDetailDto extends PostSummaryDto {
  body: string;
  sourceName: string;
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
}

export type UserRole = 'user' | 'admin';

export interface AuthenticatedUserDto {
  id: number;
  email: string;
  role: UserRole;
}

export interface AdminPostInputDto {
  title: string;
  body: string;
  imageUrl: string | null;
  sourceName: string;
  sourceUrl: string;
  keywords: string[];
}

export interface ScreeningImportErrorDto {
  rowNumber: number;
  field: string;
  code: string;
  message: string;
  value: string | null;
}

export interface MovieMetadataEnrichmentDto {
  provider: 'tmdb';
  requested: number;
  enriched: number;
  alreadyComplete: number;
  notFound: number;
  ambiguous: number;
  failed: number;
  disabled: boolean;
}

export interface ScreeningImportResultDto {
  runId: number;
  status: 'succeeded' | 'partially_succeeded' | 'failed';
  processed: number;
  inserted: number;
  updated: number;
  cancelled?: number;
  rejected: number;
  duplicates: number;
  errors: ScreeningImportErrorDto[];
  metadata: MovieMetadataEnrichmentDto;
}
export type ChileRegionCode =
  `CL-${'AP' | 'TA' | 'AN' | 'AT' | 'CO' | 'VS' | 'RM' | 'LI' | 'ML' | 'NB' | 'BI' | 'AR' | 'LR' | 'LL' | 'AI' | 'MA'}`;
export interface AdminPendingVenueDto extends VenueDto {
  regionCode: null;
  screeningCount: number;
  upcomingScreeningCount: number;
}
export interface AdminVenueValidationDto {
  id: number;
  regionCode: ChileRegionCode;
}
