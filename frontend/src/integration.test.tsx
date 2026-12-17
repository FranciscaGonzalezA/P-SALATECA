import { afterEach, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RecoveryView } from './views/RecoveryView';
import { VenueValidation } from './components/VenueValidation';
import { AdminPanel } from './adminMovies.js';
import { readQuery, viewUrl, saveQuery } from './utils/catalogQuery';
import { buildCatalogUrl } from './api/catalogApi';

afterEach(() => history.replaceState({}, '', '/'));
const respond = (data: unknown) => Response.json({ data });
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

it('conserva espacios, filtros y orden al alternar la vista semanal y las tarjetas', () => {
  history.replaceState(
    {},
    '',
    '/cartelera?buscar=La+&pagina=3&orden=destacados&fecha=2026-12-20&horario=14:00&sala=k&genero=drama',
  );
  const query = readQuery();
  expect(query).not.toHaveProperty('time');
  expect(query.search).toBe('La ');
  expect(new URL(buildCatalogUrl(query)).searchParams.get('orden')).toBe('destacados');
  expect(viewUrl(true, query)).toContain('vista=peliculas');
  expect(viewUrl(false, query)).not.toContain('vista=');
  saveQuery({ ...query, page: 1, sort: 'proximas' });
  expect(location.search).not.toMatch(/pagina|orden|horario/);
  expect(readQuery()).toMatchObject({ venue: 'k', genre: 'drama', page: 1 });
});

it('envía un enlace de recuperación', async () => {
  const api = vi.fn().mockResolvedValue(respond({ message: 'Revisa tu correo' }));
  vi.stubGlobal('fetch', api);
  history.replaceState({}, '', '/admin/recuperar');
  render(<RecoveryView />);
  fill('Correo electrónico', 'admin@example.com');
  click('Enviar enlace');
  expect(await screen.findByRole('status')).toHaveTextContent('Revisa tu correo');
  expect(api).toHaveBeenCalledWith(
    expect.stringContaining('/auth/forgot-password'),
    expect.objectContaining({ body: JSON.stringify({ email: 'admin@example.com' }) }),
  );
});

it('verifica la confirmación y retira el token de la URL después del cambio', async () => {
  const api = vi.fn().mockResolvedValue(respond({ message: 'Actualizada' }));
  vi.stubGlobal('fetch', api);
  history.replaceState({}, '', '/admin/restablecer?token=token-de-prueba');
  render(<RecoveryView />);
  fill('Nueva contraseña', 'clave-de-prueba');
  fill('Confirmar contraseña', 'clave-distinta');
  click('Guardar contraseña');
  expect(screen.getByRole('alert')).toHaveTextContent('no coinciden');
  expect(api).not.toHaveBeenCalled();
  fill('Confirmar contraseña', 'clave-de-prueba');
  click('Guardar contraseña');
  expect(await screen.findByRole('status')).toHaveTextContent('Actualizada');
  expect(location.search).toBe('');
  expect(JSON.parse(api.mock.calls[0][1].body)).toMatchObject({
    token: 'token-de-prueba',
    passwordConfirmation: 'clave-de-prueba',
  });
});

it('permite reintentar y clasificar una sala pendiente', async () => {
  const api = vi
    .fn()
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(respond([{ id: 1, name: 'Sala K', websiteUrl: 'https://example.org' }]))
    .mockResolvedValueOnce(respond({ id: 1 }));
  vi.stubGlobal('fetch', api);
  render(<VenueValidation />);
  await screen.findByRole('alert');
  click('Reintentar');
  await screen.findByText('Sala K');
  fill('Región de Sala K', 'CL-RM');
  click('Validar sala');
  await waitFor(() => expect(screen.queryByText('Sala K')).toBeNull());
  expect(api).toHaveBeenLastCalledWith(
    expect.stringContaining('/venues/1/region'),
    expect.objectContaining({ method: 'PATCH', body: '{"regionCode":"CL-RM"}' }),
  );
});

it('crea, modifica, elimina y restaura una ficha desde el panel', async () => {
  let movie = { id: 1, title: 'Lobo', contentType: 'movie', isDeleted: false };
  const api = vi.fn(async (url: string, init: RequestInit = {}) => {
    if (!url.includes('/admin/movies')) return respond([]);
    if (!init.method) return respond({ items: [movie], total: 1, pageSize: 25 });
    movie = {
      ...movie,
      ...JSON.parse(String(init.body ?? '{}')),
      isDeleted: init.method === 'DELETE',
    };
    return respond(movie);
  });
  vi.stubGlobal('fetch', api);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(
    <AdminPanel user={{ id: 1, email: 'admin@example.com', role: 'admin' }} onLogout={() => {}} />,
  );
  click('Películas');
  await screen.findByText(/Lobo \(/);
  click('Nueva película');
  fill('Título', 'Gloria');
  click('Guardar película');
  await screen.findByText(/Película creada/);
  await screen.findByText(/Gloria \(/);
  fill('Título', 'Gloria II');
  click('Guardar película');
  await screen.findByText('Película actualizada.');
  await screen.findByText(/Gloria II \(/);
  click('Eliminar de cartelera');
  await screen.findByText('Restaurar');
  click('Restaurar');
  await screen.findByText('Película restaurada.');
  expect(api.mock.calls.map(([, opts]) => opts?.method).filter(Boolean)).toEqual([
    'POST',
    'PUT',
    'DELETE',
    'POST',
  ]);
});
