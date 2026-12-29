# Pruebas de rendimiento – Salateca

**URL:** https://salateca.rpayweb.cl/
**Fecha UTC:** 2026-11-08T14:53:42.254632+00:00
**Repeticiones por dispositivo:** 5

| Escenario | Dispositivo | OK | Error | Omitidas | Promedio (ms) | P95 (ms) | Bajo umbral | Evaluación |
|---|---|---:|---:|---:|---:|---:|---|---|
| Carga de cartelera | escritorio | 5 | 0 | 0 | 454.84 | 639.18 | 5/5 | CUMPLE |
| Carga de cartelera | movil | 2 | 3 | 0 | 446.19 | 450.21 | 2/2 | NO_EVALUADO |
| Busqueda | escritorio | 5 | 0 | 0 | 63.42 | 68.77 | 5/5 | CUMPLE |
| Busqueda | movil | 2 | 0 | 3 | 60.39 | 60.55 | 2/2 | NO_EVALUADO |
| Filtro individual | escritorio | 5 | 0 | 0 | 67.95 | 71.31 | 5/5 | CUMPLE |
| Filtro individual | movil | 2 | 0 | 3 | 69.3 | 72.99 | 2/2 | NO_EVALUADO |
| Filtros combinados | escritorio | 5 | 0 | 0 | 118.98 | 129.45 | 5/5 | CUMPLE |
| Filtros combinados | movil | 2 | 0 | 3 | 111.87 | 117.57 | 2/2 | NO_EVALUADO |
| Detalle de pelicula | escritorio | 5 | 0 | 0 | 135.27 | 190.79 | — | MEDIDO_SIN_UMBRAL |
| Detalle de pelicula | movil | 2 | 0 | 3 | 136.53 | 153.99 | — | NO_EVALUADO |

## Metodología y limitaciones
- Prueba visual de navegador Chromium: mide desde la acción hasta el cambio observable del listado o la ficha, no tiempos internos de SQL o API.
- La carga de cartelera incluye abrir la vista desde Inicio y verificar una tarjeta renderizada, no solo DOMContentLoaded. No representa LCP de Inicio.
- Búsquedas y filtros verifican los parámetros de la petición, HTTP 200 y las tarjetas finales contra los identificadores de la API. Cero resultados requiere el mensaje vacío, sin carga ni error.
- En móvil se abre el panel. Entre escenarios se limpian filtros sin recargar toda la aplicación. Filtros combinados suma ambas interacciones verificadas.
- Los controles no localizados se registran NO_EJECUTADO y los fallos operativos ERROR. Solo todas las ejecuciones válidas bajo umbral acreditan cumplimiento.
- Se conserva caché dentro de cada dispositivo, pero cada iteración usa una página nueva. Registrar la conexión, versión de código y número de registros para reproducibilidad.
- Esta prueba no evalúa concurrencia, accesibilidad, seguridad, escritura/importación XLSX ni usabilidad con participantes.
- Los percentiles con cinco ejecuciones son descriptivos, no estimaciones robustas de producción.
- Revisar diagnostico_dom.json para adaptar selectores a los componentes reales del sitio.
