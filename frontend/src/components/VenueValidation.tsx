import { useState, useEffect, type FormEvent } from 'react';
import { apiBaseUrl } from '../api/base';
import type { AdminPendingVenueDto } from '@salateca/contracts';
const regions = {
  AP: 'Arica y Parinacota',
  TA: 'Tarapacá',
  AN: 'Antofagasta',
  AT: 'Atacama',
  CO: 'Coquimbo',
  VS: 'Valparaíso',
  RM: 'Metropolitana',
  LI: 'O’Higgins',
  ML: 'Maule',
  NB: 'Ñuble',
  BI: 'Biobío',
  AR: 'La Araucanía',
  LR: 'Los Ríos',
  LL: 'Los Lagos',
  AI: 'Aysén',
  MA: 'Magallanes',
};
async function request(path: string, options: RequestInit) {
  const response = await fetch(apiBaseUrl + '/admin/venues/' + path, {
    credentials: 'include',
    ...options,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'No se pudo validar la sala.');
  return result.data;
}
export function VenueValidation() {
  const [venues, setVenues] = useState<AdminPendingVenueDto[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request('pending', { signal: controller.signal })
      .then(setVenues)
      .catch(() => {
        if (!controller.signal.aborted) setError('No se pudieron cargar las salas.');
      });
    return () => controller.abort();
  }, [revision]);
  async function validate(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const regionCode = new FormData(event.currentTarget).get('regionCode');
    setBusy(true);
    setError('');
    try {
      await request(id + '/region', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regionCode }),
      });
      setVenues((items) => items.filter((item) => item.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error de conexión.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-venue-validation">
      <header className="admin-venue-validation-heading">
        <div>
          <h2>Validación de salas</h2>
          <p>Solo las salas de la Región Metropolitana aparecen en la cartelera pública.</p>
        </div>
        <strong>{venues.length} pendientes</strong>
      </header>
      {error && (
        <p role="alert">
          {error}{' '}
          <button
            onClick={() => {
              setError('');
              refresh((n) => n + 1);
            }}
          >
            Reintentar
          </button>
        </p>
      )}
      <div className="admin-venue-list">
        {venues.map((v) => (
          <article key={v.id}>
            <div className="admin-venue-copy">
              <h3>{v.name}</h3>
              <p>{[v.address, v.municipality].filter(Boolean).join(', ')}</p>
              <span>
                {v.upcomingScreeningCount} próximas de {v.screeningCount} funciones
              </span>
              {v.websiteUrl && /^https?:\/\//i.test(v.websiteUrl) && (
                <a href={v.websiteUrl} target="_blank" rel="noreferrer">
                  Sitio oficial
                </a>
              )}
            </div>
            <form className="admin-venue-action" onSubmit={(e) => validate(e, v.id)}>
              <label>
                Región de {v.name}
                <select name="regionCode" required defaultValue="">
                  <option value="">Seleccionar región</option>
                  {Object.entries(regions).map(([code, name]) => (
                    <option key={code} value={'CL-' + code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <button disabled={busy}>Validar sala</button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}
