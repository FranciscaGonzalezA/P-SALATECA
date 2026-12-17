# SALATECA

La cartelera de cine independiente de la Región Metropolitana usa la interfaz de P-SALATECA2 y la API de SALATECA. En `/cartelera` se puede cambiar de día y descargar las funciones visibles del día en formato iCalendar. **Filtrar cartelera → Ver tarjetas** abre la vista por película con ordenamiento. El enlace **Programa por día** vuelve a la vista semanal. Ambas vistas comparten filtros y paginación.

## Estructura

- `frontend/src` contiene vistas y componentes React, el cliente HTTP y la lógica compartida en `hooks/useCatalog.ts`. El módulo de películas se carga al entrar al panel.
- `backend/src` combina módulos TypeScript y JavaScript con Express. Mantiene las rutas administrativas de películas, publicaciones, salas, carga Excel y recuperación de contraseña.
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
