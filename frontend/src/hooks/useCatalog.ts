import { initialQuery, readQuery, saveQuery } from '../utils/catalogQuery';

import type { GenreDto, MovieSummaryDto, VenueDto } from '@salateca/contracts';
import { useEffect, useState } from 'react';
import { fetchCatalog, fetchGenres, fetchVenues, type CatalogQuery } from '../api/catalogApi';
import { buildPaginationItems } from '../utils/pagination';
import { localDateValue } from '../utils/localDate';

async function loadCatalog(query: CatalogQuery, signal: AbortSignal, weekly: boolean) {
  const first = await fetchCatalog(query, signal);
  if (!weekly || first.totalPages <= 1) return first;

  const items = [...first.items];
  for (let page = 2; page <= first.totalPages; page++) {
    signal.throwIfAborted();
    const next = await fetchCatalog({ ...query, page }, signal);
    if (next.demo !== first.demo) throw new Error('No fue posible completar la cartelera.');
    items.push(...next.items);
  }
  return { ...first, items, totalPages: 1 };
}

export function useCatalog(mode: 'weekly' | 'grid' = 'grid') {
  const weekly = mode === 'weekly';
  const today = localDateValue();
  const [query, setQuery] = useState(() => (weekly ? { ...readQuery(), page: 1 } : readQuery()));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [movies, setMovies] = useState<MovieSummaryDto[]>([]);
  const [venues, setVenues] = useState<VenueDto[]>([]);
  const [genres, setGenres] = useState<GenreDto[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([fetchVenues(controller.signal), fetchGenres(controller.signal)])
      .then(([venueItems, genreItems]) => {
        setVenues(venueItems);
        setGenres(genreItems);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    saveQuery(query);
    loadCatalog(query, controller.signal, weekly)
      .then((result) => {
        if (controller.signal.aborted) return;
        setMovies(result.items);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setDemo(result.demo);
      })
      .catch((requestError: unknown) => {
        if (!(requestError instanceof DOMException && requestError.name === 'AbortError')) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'No fue posible cargar la cartelera.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [query, weekly]);

  const updateQuery = (changes: Partial<CatalogQuery>) => {
    setLoading(true);
    setError(null);
    setSelectedDate(null);
    setQuery((current) => ({ ...current, ...changes, page: changes.page ?? 1 }));
  };

  const resetQuery = () => {
    setLoading(true);
    setError(null);
    setSelectedDate(null);
    setQuery({ ...initialQuery });
    setFiltersOpen(false);
  };

  const activeFilterCount = [query.search, query.date, query.venue, query.genre].filter(Boolean).length;
  const paginationItems = buildPaginationItems(query.page, totalPages);

  return {
    today,
    query,
    filtersOpen,
    setFiltersOpen,
    movies,
    venues,
    genres,
    total,
    totalPages,
    loading,
    error,
    demo,
    updateQuery,
    resetQuery,
    activeFilterCount,
    paginationItems,
    selectedDate,
    setSelectedDate,
  };
}
