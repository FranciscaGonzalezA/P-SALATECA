# Administración de películas

En `/admin`, la sección **Películas** permite buscar por título o dirección,
crear y editar fichas, eliminarlas de la cartelera y restaurarlas desde el filtro
**Eliminadas**. Todas las operaciones requieren la sesión y el rol `admin`
existentes. La eliminación pide confirmación y conserva funciones, géneros,
recursos y demás relaciones.

Se editan los datos de la tabla `movies`: título, título original, año, duración,
dirección, sinopsis, tipo de contenido e identificador y valores de TMDB. Los datos
de TMDB son opcionales y se ingresan manualmente; este formulario no consulta TMDB.
Los identificadores internos, las fechas de auditoría y el origen y fecha de
sincronización siguen siendo gestionados por el sistema. No se gestionan imágenes
ni funciones desde este formulario.

La clave canónica se calcula al crear usando la normalización del importador XLSX
y se conserva al editar el título. Esto permite que futuras importaciones encuentren
la misma ficha, incluso si fue eliminada. El importador existente puede actualizar
el título desde el XLSX; no modifica el estado de eliminación. Las restricciones
actuales de clave canónica/año y de ID de TMDB siguen vigentes, también para las
películas eliminadas. Sus conflictos se informan como HTTP 409.

Crear una ficha no crea funciones. Restaurarla solamente habilita su visibilidad:
la cartelera conserva sus filtros actuales de funciones vigentes, región y tipo
de contenido. Las películas eliminadas tampoco aparecen en el detalle público ni
en la consulta pública de sus funciones.

## Migración

Aplicar `database/migrations/016_movie_soft_delete.sql` antes de iniciar la versión
actualizada de la API. Agrega únicamente `movies.is_deleted`, con valor inicial
`FALSE`, por lo que las películas existentes conservan su visibilidad.

En una base local/de pruebas con las migraciones previas registradas correctamente
en `schema_migrations`, ejecutar desde la raíz:

```powershell
pnpm db:migrate
```

El comando ejecuta **todas** las migraciones pendientes. Si el esquema fue creado
manualmente y no tiene el historial registrado, aplicar únicamente el archivo 016
con el cliente MySQL y registrar su nombre en `schema_migrations` según el mecanismo
de operación existente; no ejecutar de nuevo las migraciones históricas. La
migración 016 debe ejecutarse una sola vez.

## Verificación

`backend/src/adminMovies.test.ts` cubre permisos y origen en todas las rutas,
búsqueda, creación, edición, eliminación, restauración, datos inválidos, fichas
inexistentes, conflictos de unicidad, parámetros SQL, exclusión pública y
compatibilidad con importaciones XLSX. Usa repositorios y conexiones simulados,
sin cargar credenciales ni conectarse a una base real. No sustituye una prueba de
la migración y las consultas sobre MySQL.

Ejecutar `pnpm test`, `pnpm lint` y `pnpm build`. El frontend recuperado no tiene
pruebas automatizadas de interfaz; comprobar en una base de pruebas el recorrido
crear → editar → eliminar → importar XLSX → restaurar antes de desplegar.
