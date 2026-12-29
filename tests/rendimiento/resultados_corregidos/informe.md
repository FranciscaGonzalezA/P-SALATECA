# Pruebas de rendimiento – Salateca

**URL:** https://salateca.rpayweb.cl/
**Fecha UTC:** 2026-11-08T14:51:58.666759+00:00
**Repeticiones por dispositivo:** 5

| Escenario | Dispositivo | OK | Error | Omitidas | Promedio (ms) | P95 (ms) | Bajo umbral | Evaluación |
|---|---|---:|---:|---:|---:|---:|---|---|
| Carga de cartelera | escritorio | 5 | 0 | 0 | 853.0 | 1408.8 | 5/5 | CUMPLE |
| Carga de cartelera | movil | 5 | 0 | 0 | 810.42 | 1383.58 | 5/5 | CUMPLE |
| Busqueda | escritorio | 5 | 0 | 0 | 82.23 | 133.99 | 5/5 | CUMPLE |
| Busqueda | movil | 5 | 0 | 0 | 52.1 | 55.38 | 5/5 | CUMPLE |
| Filtro individual | escritorio | 5 | 0 | 0 | 69.69 | 74.62 | 5/5 | CUMPLE |
| Filtro individual | movil | 4 | 1 | 0 | 63.77 | 64.66 | 4/4 | NO_EVALUADO |
| Filtros combinados | escritorio | 5 | 0 | 0 | 114.06 | 122.29 | 5/5 | CUMPLE |
| Filtros combinados | movil | 5 | 0 | 0 | 101.66 | 114.07 | 5/5 | CUMPLE |
| Detalle de pelicula | escritorio | 5 | 0 | 0 | 161.08 | 216.98 | — | MEDIDO_SIN_UMBRAL |
| Detalle de pelicula | movil | 5 | 0 | 0 | 144.26 | 165.06 | — | MEDIDO_SIN_UMBRAL |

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
