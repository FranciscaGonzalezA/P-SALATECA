// Use the recovered application's React instance: importing another runtime
// would break hooks. Keep the new admin UI outside the recovered bundle.
export function createAdminPanel(React, PostsView) {
  const { createElement: h, useState, useEffect } = React;
  const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
  const fields = [
    ['title', 'Título', 'text', 255],
    ['originalTitle', 'Título original', 'text', 255],
    ['releaseYear', 'Año de estreno', 'number', 1888, 2200],
    ['durationMinutes', 'Duración (minutos)', 'number', 1, 1440],
    ['director', 'Dirección', 'text', 255],
    ['synopsis', 'Sinopsis', 'textarea', 16000],
    ['tmdbId', 'ID de TMDB (opcional)', 'number', 1, 4294967295],
    ['tmdbVoteAverage', 'Valoración TMDB', 'number', 0, 10, '0.01'],
    ['tmdbVoteCount', 'Cantidad de votos TMDB', 'number', 0, 4294967295],
    ['tmdbPopularity', 'Popularidad TMDB', 'number', 0, 99999999.9999, '0.0001'],
  ];
  const emptyMovie = () => ({
    ...Object.fromEntries(fields.map(([key]) => [key, ''])),
    contentType: 'movie',
  });
  async function request(path = '', options = {}) {
    const response = await fetch(`${base}/admin/movies${path}`, {
      credentials: 'include',
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
    const body = await response.json();
    if (!response.ok)
      throw new Error(body.error?.message || 'No fue posible completar la solicitud.');
    return body.data;
  }

  function MoviesView({ user, onLogout }) {
    const [query, setQuery] = useState({ search: '', status: 'active', page: 1 });
    const [search, setSearch] = useState('');
    const [list, setList] = useState({ items: [], total: 0, pageSize: 25 });
    const [selected, setSelected] = useState(null);
    const [draft, setDraft] = useState(emptyMovie);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
      let active = true;
      setLoading(true);
      setError(null);
      request(`?${new URLSearchParams(query)}`)
        .then((data) => {
          if (active) setList(data);
        })
        .catch((error) => {
          if (active) setError(error.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [query, revision]);

    function edit(movie) {
      setSelected(movie);
      setDraft(
        movie
          ? {
              ...emptyMovie(),
              ...Object.fromEntries(fields.map(([key]) => [key, movie[key] ?? ''])),
              contentType: movie.contentType,
            }
          : emptyMovie(),
      );
      setError(null);
      setMessage(null);
    }
    async function save(event) {
      event.preventDefault();
      setBusy(true);
      setError(null);
      setMessage(null);
      const payload = { contentType: draft.contentType };
      for (const [key, , type] of fields) {
        payload[key] =
          draft[key] === '' ? null : type === 'number' ? Number(draft[key]) : draft[key];
      }
      try {
        const movie = await request(selected ? `/${selected.id}` : '', {
          method: selected ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        });
        edit(movie);
        setMessage(
          selected ? 'Película actualizada.' : 'Película creada. No se han generado funciones.',
        );
        setRevision((value) => value + 1);
      } catch (error) {
        setError(error.message);
      } finally {
        setBusy(false);
      }
    }
    async function changeVisibility(movie) {
      if (
        !movie.isDeleted &&
        !window.confirm(
          `¿Eliminar “${movie.title}” de la cartelera? Se conservarán su ficha y funciones. Puedes restaurarla desde este panel.`,
        )
      )
        return;
      setBusy(true);
      setError(null);
      setMessage(null);
      try {
        const updated = await request(`/${movie.id}${movie.isDeleted ? '/restore' : ''}`, {
          method: movie.isDeleted ? 'POST' : 'DELETE',
        });
        if (selected?.id === movie.id) setSelected(updated);
        setMessage(
          movie.isDeleted ? 'Película restaurada.' : 'Película eliminada de la cartelera.',
        );
        setRevision((value) => value + 1);
      } catch (error) {
        setError(error.message);
      } finally {
        setBusy(false);
      }
    }

    return h(
      'section',
      { className: 'admin-page page-section' },
      h(
        'header',
        { className: 'admin-heading' },
        h(
          'div',
          null,
          h('p', { className: 'eyebrow' }, 'Panel administrativo'),
          h('h1', null, 'Películas'),
          h('p', null, `Sesión iniciada como ${user.email}`),
        ),
        h('button', { type: 'button', onClick: onLogout, disabled: busy }, 'Cerrar sesión'),
      ),
      h(
        'p',
        null,
        'Administra las fichas. Crear o restaurar una película no genera funciones; su aparición en cartelera depende de las funciones vigentes.',
      ),
      error && h('p', { role: 'alert', className: 'admin-message is-error' }, error),
      message && h('p', { role: 'status', className: 'admin-message' }, message),
      h(
        'form',
        {
          className: 'admin-post-form movie-search',
          onSubmit: (event) => {
            event.preventDefault();
            setQuery({ ...query, search, page: 1 });
          },
        },
        h(
          'label',
          null,
          'Buscar por título o dirección',
          h('input', {
            value: search,
            maxLength: 255,
            onChange: (event) => setSearch(event.target.value),
          }),
        ),
        h(
          'label',
          null,
          'Estado',
          h(
            'select',
            {
              value: query.status,
              disabled: busy,
              onChange: (event) => setQuery({ ...query, status: event.target.value, page: 1 }),
            },
            h('option', { value: 'active' }, 'Activas'),
            h('option', { value: 'deleted' }, 'Eliminadas'),
            h('option', { value: 'all' }, 'Todas'),
          ),
        ),
        h('button', { disabled: busy }, 'Buscar'),
      ),
      h(
        'div',
        { className: 'admin-layout' },
        h(
          'div',
          {
            className: 'admin-post-list',
            'aria-label': 'Películas existentes',
            'aria-busy': loading,
          },
          h(
            'button',
            { className: 'admin-new-button', disabled: busy, onClick: () => edit(null) },
            'Nueva película',
          ),
          loading
            ? h('p', { role: 'status' }, 'Cargando películas…')
            : h(
                React.Fragment,
                null,
                !list.items.length && h('p', null, 'No hay películas para esta búsqueda.'),
                ...list.items.map((movie) =>
                  h(
                    'article',
                    { key: movie.id, className: selected?.id === movie.id ? 'is-current' : '' },
                    h(
                      'button',
                      { className: 'admin-post-title', disabled: busy, onClick: () => edit(movie) },
                      `${movie.title} (${movie.releaseYear ?? 'sin año'})${movie.isDeleted ? ' · Eliminada' : ''}`,
                    ),
                    h(
                      'button',
                      {
                        className: 'admin-delete',
                        disabled: busy,
                        onClick: () => changeVisibility(movie),
                      },
                      movie.isDeleted ? 'Restaurar' : 'Eliminar de cartelera',
                    ),
                  ),
                ),
                h(
                  'div',
                  { className: 'movie-pagination' },
                  h(
                    'button',
                    {
                      disabled: busy || query.page === 1,
                      onClick: () => setQuery({ ...query, page: query.page - 1 }),
                    },
                    'Anterior',
                  ),
                  h('span', null, `Página ${query.page} · ${list.total} películas`),
                  h(
                    'button',
                    {
                      disabled: busy || query.page * list.pageSize >= list.total,
                      onClick: () => setQuery({ ...query, page: query.page + 1 }),
                    },
                    'Siguiente',
                  ),
                ),
              ),
        ),
        h(
          'form',
          { className: 'admin-post-form', onSubmit: save },
          h('h2', null, selected ? 'Editar película' : 'Nueva película'),
          selected &&
            h(
              'p',
              null,
              `ID: ${selected.id} · Clave de importación: ${selected.canonicalTitle} · ${selected.isDeleted ? 'Eliminada' : 'Activa'}`,
            ),
          h(
            'p',
            null,
            'La clave de importación se conserva al editar el título. Los campos TMDB son datos opcionales; no consultan servicios externos.',
          ),
          ...fields.map(([key, label, type, minOrLength, max, step]) =>
            h(
              'label',
              { key },
              label,
              h(type === 'textarea' ? 'textarea' : 'input', {
                name: key,
                type: type === 'textarea' ? undefined : type,
                value: draft[key],
                disabled: busy,
                required: key === 'title',
                maxLength: type === 'number' ? undefined : minOrLength,
                min: type === 'number' ? minOrLength : undefined,
                max,
                step: type === 'number' ? step || 1 : undefined,
                onChange: (event) => setDraft({ ...draft, [key]: event.target.value }),
              }),
            ),
          ),
          h(
            'label',
            null,
            'Tipo de contenido',
            h(
              'select',
              {
                value: draft.contentType,
                disabled: busy,
                onChange: (event) => setDraft({ ...draft, contentType: event.target.value }),
              },
              h('option', { value: 'movie' }, 'Película'),
              h('option', { value: 'activity' }, 'Actividad'),
            ),
          ),
          selected &&
            h(
              'p',
              null,
              `Origen de metadatos: ${selected.metadataSource ?? 'Sin origen'} · Última sincronización: ${selected.metadataSyncedAt ?? 'Sin sincronizar'}`,
            ),
          h('button', { disabled: busy }, busy ? 'Guardando…' : 'Guardar película'),
        ),
      ),
    );
  }

  return function AdminPanel(props) {
    const [section, setSection] = useState('posts');
    return h(
      React.Fragment,
      null,
      h(
        'nav',
        { className: 'page-section movie-admin-nav', 'aria-label': 'Secciones administrativas' },
        h(
          'button',
          { 'aria-pressed': section === 'posts', onClick: () => setSection('posts') },
          'Publicaciones',
        ),
        h(
          'button',
          { 'aria-pressed': section === 'movies', onClick: () => setSection('movies') },
          'Películas',
        ),
      ),
      h(section === 'movies' ? MoviesView : PostsView, props),
    );
  };
}
