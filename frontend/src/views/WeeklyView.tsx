import { viewUrl } from '../utils/catalogQuery';
import { useCatalog } from '../hooks/useCatalog';
import { useMemo } from 'react';
import type { MovieSummaryDto, ScreeningDto } from '@salateca/contracts';
interface WeeklyViewProps {
  onMovie: (movieId: number) => void;
}

interface ProgramEntry {
  movie: MovieSummaryDto;
  screening: ScreeningDto;
}

interface ProgramDay {
  date: string;
  entries: ProgramEntry[];
}

const weekdayFormatter = new Intl.DateTimeFormat('es-CL', { weekday: 'long' });
const monthFormatter = new Intl.DateTimeFormat('es-CL', { month: 'long' });

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year!, month! - 1, day!);
}

function formatProgramDay(value: string): string {
  const date = parseLocalDate(value);
  return `${weekdayFormatter.format(date)} ${date.getDate()}`.toLocaleUpperCase('es-CL');
}

function formatProgramPeriod(days: ProgramDay[]): string {
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) return 'PROGRAMACIÓN SEMANAL';

  const start = parseLocalDate(first.date);
  const end = parseLocalDate(last.date);
  const sameMonth =
    start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();

  if (sameMonth) {
    return `PERÍODO DEL ${start.getDate()} AL ${end.getDate()} DE ${monthFormatter
      .format(end)
      .toLocaleUpperCase('es-CL')}`;
  }

  return `PERÍODO DEL ${start.getDate()} DE ${monthFormatter
    .format(start)
    .toLocaleUpperCase('es-CL')} AL ${end.getDate()} DE ${monthFormatter
    .format(end)
    .toLocaleUpperCase('es-CL')}`;
}

function calendarTimestamp(value: string): string {
  return new Date(value)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function escapeCalendarText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildCalendarHref(day: ProgramDay | undefined): string | undefined {
  if (!day) return undefined;

  const events = day.entries.flatMap(({ movie, screening }) => {
    const startsAt = new Date(screening.startsAt);
    const endsAt = new Date(startsAt.getTime() + (movie.durationMinutes ?? 120) * 60_000);
    return [
      'BEGIN:VEVENT',
      `UID:screening-${screening.id}@salateca.cl`,
      `DTSTAMP:${calendarTimestamp(screening.capturedAt)}`,
      `DTSTART:${calendarTimestamp(screening.startsAt)}`,
      `DTEND:${calendarTimestamp(endsAt.toISOString())}`,
      `SUMMARY:${escapeCalendarText(movie.title)}`,
      `LOCATION:${escapeCalendarText(screening.venue.name)}`,
      `URL:${screening.officialUrl}`,
      'END:VEVENT',
    ];
  });
  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Salateca//Cartelera semanal//ES',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(calendar)}`;
}

export function WeeklyView({ onMovie }: WeeklyViewProps) {
  const {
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
  } = useCatalog();
  const scheduleDays = useMemo<ProgramDay[]>(() => {
    const entriesByDate = new Map<string, ProgramEntry[]>();

    for (const movie of movies) {
      for (const screening of movie.screenings) {
        const entries = entriesByDate.get(screening.date) ?? [];
        entries.push({ movie, screening });
        entriesByDate.set(screening.date, entries);
      }
    }

    return [...entriesByDate.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, entries]) => ({
        date,
        entries: entries.sort((left, right) =>
          left.screening.time.localeCompare(right.screening.time),
        ),
      }));
  }, [movies]);

  const selectedDateIndex = scheduleDays.findIndex((day) => day.date === selectedDate);
  const activeDateIndex = selectedDateIndex >= 0 ? selectedDateIndex : 0;
  const activeDay = scheduleDays[activeDateIndex];
  const activeBackdrop = activeDay?.entries.find(({ movie }) => movie.posterUrl)?.movie.posterUrl;
  const calendarHref = buildCalendarHref(activeDay);

  const showPreviousDay = () => {
    const previousDay = scheduleDays[activeDateIndex - 1];
    if (previousDay) setSelectedDate(previousDay.date);
  };

  const showNextDay = () => {
    const nextDay = scheduleDays[activeDateIndex + 1];
    if (nextDay) setSelectedDate(nextDay.date);
  };

  return (
    <section className="catalog-page catalog-page-weekly">
      <div className="catalog-stage">
        {activeBackdrop && (
          <img className="catalog-stage-media" src={activeBackdrop} alt="" aria-hidden="true" />
        )}
        <div className="catalog-stage-tint" aria-hidden="true" />

        <div className="catalog-stage-inner">
          <header className="catalog-heading">
            <p className="eyebrow">Región Metropolitana · Programación independiente</p>
            <div className="catalog-title-lockup">
              <h1>Cartelera</h1>
              <span>Semanal</span>
            </div>
            <p className="catalog-period">{formatProgramPeriod(scheduleDays)}</p>
            <div className="catalog-heading-actions">
              {calendarHref && activeDay && (
                <a href={calendarHref} download={`cartelera-${activeDay.date}.ics`}>
                  <span aria-hidden="true">▣</span>
                  Agregar al calendario
                </a>
              )}
              <button
                type="button"
                className="filter-toggle"
                aria-controls="catalog-filters"
                aria-expanded={filtersOpen}
                aria-label={filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}
                onClick={() => setFiltersOpen((current) => !current)}
              >
                <span>Filtrar cartelera</span>
                {activeFilterCount > 0 && (
                  <span
                    className="filter-count"
                    aria-label={`${activeFilterCount} filtros activos`}
                  >
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </header>

          {demo && (
            <div className="demo-notice" role="status">
              Vista con datos de demostración. Al conectar MySQL se utilizará la cartelera de la
              API.
            </div>
          )}

          <form
            id="catalog-filters"
            className={`filter-panel${filtersOpen ? ' is-open' : ''}`}
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="search-field">
              <label htmlFor="catalog-search">Buscar película o dirección</label>
              <input
                id="catalog-search"
                type="search"
                value={query.search ?? ''}
                placeholder="Ej. cine chileno"
                onChange={(event) => updateQuery({ search: event.target.value || undefined })}
              />
            </div>
            <div>
              <label htmlFor="catalog-date">Fecha</label>
              <input
                id="catalog-date"
                type="date"
                min={today}
                value={query.date ?? ''}
                onChange={(event) => updateQuery({ date: event.target.value || undefined })}
              />
            </div>
            <div>
              <label htmlFor="catalog-time">Horario</label>
              <input
                id="catalog-time"
                type="time"
                value={query.time ?? ''}
                onChange={(event) => updateQuery({ time: event.target.value || undefined })}
              />
            </div>
            <div>
              <label htmlFor="catalog-venue">Sala</label>
              <select
                id="catalog-venue"
                value={query.venue ?? ''}
                onChange={(event) => updateQuery({ venue: event.target.value || undefined })}
              >
                <option value="">Todas las salas</option>
                {venues.map((venue) => (
                  <option value={venue.slug} key={venue.id}>
                    {venue.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="catalog-genre">Género</label>
              <select
                id="catalog-genre"
                value={query.genre ?? ''}
                onChange={(event) => updateQuery({ genre: event.target.value || undefined })}
              >
                <option value="">Todos los géneros</option>
                {genres.map((genre) => (
                  <option value={genre.slug} key={genre.id}>
                    {genre.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="view-options">
              <a href={viewUrl(true, query)}>Ver tarjetas</a>
              <button type="button" className="clear-button" onClick={resetQuery}>
                Limpiar filtros
              </button>
            </div>
          </form>

          <div className="results-bar" aria-live="polite">
            <p>{loading ? 'Actualizando cartelera…' : `${total} películas encontradas`}</p>
            <span>Información actualizada desde cada fuente</span>
          </div>

          {loading ? (
            <div className="loading-program" aria-label="Cargando cartelera">
              {Array.from({ length: 8 }, (_, index) => (
                <span className="loading-program-item" aria-hidden="true" key={index} />
              ))}
            </div>
          ) : error ? (
            <div className="state-card error-state" role="alert">
              <h2>No pudimos cargar la cartelera</h2>
              <p>{error}</p>
              <button type="button" onClick={() => updateQuery({ page: query.page })}>
                Reintentar
              </button>
            </div>
          ) : movies.length === 0 || !activeDay ? (
            <div className="state-card">
              <h2>No hay funciones para estos filtros</h2>
              <p>Prueba otra fecha o amplía la selección de salas y géneros.</p>
              <button type="button" onClick={resetQuery}>
                Ver toda la cartelera
              </button>
            </div>
          ) : (
            <div className="catalog-program">
              <button
                type="button"
                className="catalog-program-arrow is-previous"
                aria-label="Ver día anterior"
                disabled={activeDateIndex === 0}
                onClick={showPreviousDay}
              >
                ‹
              </button>

              <section className="catalog-program-day" aria-live="polite">
                <h2>{formatProgramDay(activeDay.date)}</h2>
                <div className="catalog-program-list">
                  {activeDay.entries.map(({ movie, screening }) => (
                    <button
                      type="button"
                      className="catalog-program-item"
                      aria-label={`Ver ${movie.title} y sus funciones`}
                      onClick={() => onMovie(movie.id)}
                      key={screening.id}
                    >
                      <strong>{movie.title}</strong>
                      <span>
                        {screening.venue.name} · {screening.time}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <button
                type="button"
                className="catalog-program-arrow is-next"
                aria-label="Ver siguiente día"
                disabled={activeDateIndex >= scheduleDays.length - 1}
                onClick={showNextDay}
              >
                ›
              </button>
            </div>
          )}

          {totalPages > 1 && (
            <nav className="pagination" aria-label="Paginación de la cartelera">
              <button
                type="button"
                className="pagination-direction is-previous"
                disabled={query.page === 1}
                onClick={() => updateQuery({ page: query.page - 1 })}
              >
                ← Anterior
              </button>
              <div className="pagination-pages">
                {paginationItems.map((item) =>
                  typeof item === 'number' ? (
                    <button
                      type="button"
                      className={`pagination-page${item === query.page ? ' is-current' : ''}`}
                      aria-label={
                        item === query.page ? `Página ${item}, actual` : `Ir a la página ${item}`
                      }
                      aria-current={item === query.page ? 'page' : undefined}
                      onClick={() => item !== query.page && updateQuery({ page: item })}
                      key={item}
                    >
                      {item}
                    </button>
                  ) : (
                    <span className="pagination-ellipsis" aria-hidden="true" key={item}>
                      …
                    </span>
                  ),
                )}
              </div>
              <button
                type="button"
                className="pagination-direction is-next"
                disabled={query.page >= totalPages}
                onClick={() => updateQuery({ page: query.page + 1 })}
              >
                Siguiente →
              </button>
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}
