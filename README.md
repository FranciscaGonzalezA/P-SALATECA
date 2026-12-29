# SALATECA

Esta rama recupera el backend TypeScript de P-SALATECA2 (commit d6f223e, árbol de backend idéntico al de 3f069b6). La interfaz corresponde a salateca.rpayweb.cl y mantiene la cartelera por tarjetas, sus filtros y el panel administrativo.

## Estructura

- `frontend/src` contiene vistas y componentes React, el cliente HTTP en `api` y el panel de películas en `adminMovies.js`.
- `backend/src` usa Express. Sobre la base original se integraron el orden de cartelera, la exclusión de películas eliminadas, la reutilización de películas al importar Excel, la protección de solicitudes y las rutas administrativas de películas, publicaciones, salas, carga Excel y recuperación de contraseña.
- `packages/contracts` define los tipos compartidos. La compilación recursiva construye este paquete antes que las aplicaciones.
- `database/migrations` mantiene las 16 migraciones del proyecto actual. Revisa [la migración 016](docs/admin-movies.md) antes de actualizar una instalación existente.
- `scraper` incluye normalización y pruebas. La carga habitual sigue siendo XLSX. No hay conectores productivos habilitados.

El [informe de recuperación](docs/cpanel-recovery.md) describe la versión anterior. Evita regenerar los archivos fuente a partir de los paquetes de cPanel históricos.

## Puesta en marcha

Requisitos: Node.js 22 o superior, pnpm 11, MySQL 8.4 o Docker.

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile
pnpm --filter @salateca/contracts build
docker compose up -d mysql
pnpm dev
```

Si MySQL está instalado directamente en Windows, crea la base y el usuario indicados en tu
`.env`, ejecuta las migraciones en orden y luego inicia los servicios. Nunca confirmes `.env`.

El cliente usa `VITE_API_BASE_URL` con valor predeterminado `/api/v1`. En desarrollo, Vite redirige las peticiones a `BACKEND_PORT`. Si la API está en otro dominio, configura la URL completa antes de compilar.

Servicios locales:

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000/api/v1`
- Estado API: `http://localhost:3000/api/v1/health`

## Comandos

```powershell
pnpm dev            # inicia frontend y backend
pnpm build          # compila todos los paquetes
pnpm lint           # ejecuta análisis estático
pnpm test           # ejecuta pruebas
pnpm format:check   # comprueba formato
pnpm test:coverage  # ejecuta pruebas con umbrales de cobertura
pnpm quality        # comprueba formato, lint, cobertura y compilación
```

Consulta [docs/setup.md](docs/setup.md), [docs/architecture.md](docs/architecture.md) y
[docs/conventions.md](docs/conventions.md) antes de implementar nuevas historias.

La revisión de los 111 temas de producción está en
[docs/production-readiness.md](docs/production-readiness.md), con evidencia y pendientes.
El procedimiento de operación y aceptación está en [docs/operations.md](docs/operations.md).
