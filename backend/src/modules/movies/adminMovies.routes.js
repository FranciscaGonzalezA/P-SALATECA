import { Router } from 'express';
import { createAuthenticate, requireRole, requireTrustedOrigin } from '../auth/auth.http.js';
import { movieIdSchema, movieListSchema, movieSchema } from './adminMovies.schemas.js';

export function createAdminMoviesRouter(authService, repository) {
  const router = Router();
  router.use(
    '/admin/movies',
    createAuthenticate(authService),
    requireRole('admin'),
    requireTrustedOrigin,
  );
  const invalid = (response, message) =>
    response.status(400).json({ error: { code: 'invalid_parameters', message } });
  router.get('/admin/movies', async (request, response) => {
    const query = movieListSchema.safeParse(request.query);
    if (!query.success)
      return invalid(response, 'La búsqueda, el estado o la página no son válidos.');
    response.json({ data: await repository.list(query.data) });
  });
  const save = (operation) => async (request, response) => {
    const id = movieIdSchema.safeParse(request.params.id);
    if (operation !== 'create' && !id.success)
      return invalid(response, 'El ID de película no es válido.');
    let movie;
    if (operation === 'create' || operation === 'update') {
      const parsed = movieSchema.safeParse(request.body);
      if (!parsed.success)
        return invalid(
          response,
          `Revisa los campos de la película: ${[...new Set(parsed.error.issues.map((issue) => issue.path.join('.') || 'ficha'))].join(', ')}. Título obligatorio (máximo 255 caracteres), año entre 1888 y 2200 y duración entre 1 y 1440 minutos.`,
        );
      movie = parsed.data;
    }
    try {
      const result =
        operation === 'create'
          ? await repository.create(movie)
          : operation === 'update'
            ? await repository.update(id.data, movie)
            : await repository.setDeleted(id.data, operation === 'delete');
      if (!result)
        return response
          .status(404)
          .json({ error: { code: 'movie_not_found', message: 'La película no existe.' } });
      response.status(operation === 'create' ? 201 : 200).json({ data: result });
    } catch (error) {
      if (error?.code !== 'ER_DUP_ENTRY') throw error;
      response.status(409).json({
        error: {
          code: 'duplicate_movie',
          message:
            'Ya existe una película con esa clave y año o con ese ID de TMDB. Revisa también las películas eliminadas y restáuralas si corresponde.',
        },
      });
    }
  };
  router.post('/admin/movies', save('create'));
  router.put('/admin/movies/:id', save('update'));
  router.delete('/admin/movies/:id', save('delete'));
  router.post('/admin/movies/:id/restore', save('restore'));
  return router;
}
