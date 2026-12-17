import type { CatalogQuery } from '../api/catalogApi';
export const initialQuery: CatalogQuery = { page: 1, pageSize: 30 };
export function readQuery(): CatalogQuery {
  const params = new URLSearchParams(location.search);
  const page = Number(params.get('pagina'));
  const sort = params.get('orden');
  return {
    ...initialQuery,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    search: params.get('buscar') || undefined,
    date: params.get('fecha') || undefined,
    time: params.get('horario') || undefined,
    venue: params.get('sala') || undefined,
    genre: params.get('genero') || undefined,
    sort:
      sort === 'destacados' || sort === 'alfabetico_asc' || sort === 'alfabetico_desc'
        ? sort
        : undefined,
  };
}
export function saveQuery(query: CatalogQuery) {
  if (location.pathname !== '/cartelera') return;
  history.replaceState(history.state, '', queryUrl(query));
}
function queryUrl(query: CatalogQuery) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries({
    buscar: query.search,
    fecha: query.date,
    horario: query.time,
    sala: query.venue,
    genero: query.genre,
    orden: query.sort === 'proximas' ? undefined : query.sort,
    pagina: query.page > 1 ? String(query.page) : undefined,
  })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  return url;
}
export function viewUrl(grid: boolean, query: CatalogQuery) {
  const url = queryUrl(query);
  if (grid) url.searchParams.set('vista', 'peliculas');
  else url.searchParams.delete('vista');
  return '/cartelera' + url.search;
}
