import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { demoGenres, demoMovies, demoVenues } from '../data/demoCatalog';
import { localDateValue } from '../utils/localDate';
import { CatalogView as WeeklyView } from './CatalogView';

const { fetchCatalog, fetchGenres, fetchVenues } = vi.hoisted(() => ({
  fetchCatalog: vi.fn(),
  fetchGenres: vi.fn(),
  fetchVenues: vi.fn(),
}));

vi.mock('../api/catalogApi', () => ({
  fetchCatalog,
  fetchGenres,
  fetchVenues,
}));

describe('WeeklyView', () => {
  beforeEach(() => {
    fetchCatalog.mockReset().mockResolvedValue({
      items: demoMovies.slice(0, 2),
      total: 8,
      totalPages: 1,
      elapsedMs: 2,
      demo: false,
    });
    fetchGenres.mockReset().mockResolvedValue(demoGenres);
    fetchVenues.mockReset().mockResolvedValue(demoVenues);
  });

  it('representa el programa semanal mientras carga la cartelera', () => {
    fetchCatalog.mockReset().mockReturnValue(new Promise(() => undefined));
    const { container } = render(<WeeklyView onMovie={() => undefined} />);

    expect(screen.getByLabelText('Cargando cartelera')).toBeInTheDocument();
    expect(container.querySelectorAll('.loading-program-item')).toHaveLength(8);
  });

  it('carga resultados y traduce filtros a una nueva consulta', async () => {
    const onMovie = vi.fn();
    render(<WeeklyView onMovie={onMovie} />);
    expect(await screen.findByText('8 películas encontradas')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar película o dirección'), {
      target: { value: 'lobo' },
    });
    await waitFor(() =>
      expect(fetchCatalog).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'lobo', page: 1 }),
        expect.any(AbortSignal),
      ),
    );

    fireEvent.change(screen.getByLabelText('Sala'), {
      target: { value: 'sala-k' },
    });
    await waitFor(() =>
      expect(fetchCatalog).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'lobo', venue: 'sala-k' }),
        expect.any(AbortSignal),
      ),
    );

    expect(screen.getByRole('heading', { name: 'SÁBADO 1 DE AGOSTO' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agregar al calendario' })).toHaveAttribute(
      'download',
      'cartelera-2026-08-01.ics',
    );

    const movieButtons = await screen.findAllByRole('button', {
      name: /Ver .+ y sus funciones/,
    });
    await userEvent.click(movieButtons[0]!);
    expect(onMovie).toHaveBeenCalledWith(1);

    await userEvent.click(screen.getByRole('button', { name: 'Ver siguiente día' }));
    expect(screen.getByRole('heading', { name: 'LUNES 3 DE AGOSTO' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    await waitFor(() =>
      expect(fetchCatalog).toHaveBeenLastCalledWith(
        { page: 1, pageSize: 30 },
        expect.any(AbortSignal),
      ),
    );
  });

  it('permite desplegar y contraer los filtros', async () => {
    render(<WeeklyView onMovie={() => undefined} />);

    const toggle = screen.getByRole('button', { name: 'Mostrar filtros' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Ocultar filtros' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.queryByLabelText('Horario')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Fecha')).toHaveAttribute('min', localDateValue());
  });

  it('reúne las funciones del mismo día y permite recorrer todas las fechas sin paginación', async () => {
    const meta = { total: 2, totalPages: 2, elapsedMs: 1, demo: true };
    fetchCatalog
      .mockResolvedValueOnce({ ...meta, items: [demoMovies[0]] })
      .mockResolvedValueOnce({ ...meta, items: [demoMovies[1]] });
    render(<WeeklyView onMovie={() => undefined} />);

    expect(await screen.findByRole('status')).toHaveTextContent('datos de demostración');
    expect(fetchCatalog).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 }),
      expect.any(AbortSignal),
    );
    expect(screen.queryByLabelText('Paginación de la cartelera')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /y sus funciones/ })).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Ver siguiente día' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ver siguiente día' }));
    expect(screen.getByRole('heading', { name: 'MARTES 4 DE AGOSTO' })).toBeInTheDocument();
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
  });

  it('presenta estados vacío y de error con recuperación', async () => {
    fetchCatalog.mockResolvedValueOnce({
      items: [],
      total: 0,
      totalPages: 0,
      elapsedMs: 1,
      demo: false,
    });
    const { unmount } = render(<WeeklyView onMovie={() => undefined} />);
    expect(await screen.findByText('No hay funciones para estos filtros')).toBeInTheDocument();
    unmount();

    fetchCatalog.mockReset().mockRejectedValue(new Error('API no disponible'));
    render(<WeeklyView onMovie={() => undefined} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('API no disponible');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
  });
});
