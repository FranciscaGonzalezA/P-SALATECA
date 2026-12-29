# Pruebas de rendimiento – Salateca

**URL:** https://salateca.rpayweb.cl/
**Fecha UTC:** 2026-11-08T15:05:49.245846+00:00
**Repeticiones por dispositivo:** 5

| Escenario | Dispositivo | OK | Error | Omitidas | Promedio (ms) | P95 (ms) | Bajo umbral | Evaluación |
|---|---|---:|---:|---:|---:|---:|---|---|
| Carga de cartelera | escritorio | 5 | 0 | 0 | 409.15 | 497.29 | 5/5 | CUMPLE |
| Carga de cartelera | movil | 5 | 0 | 0 | 444.92 | 604.84 | 5/5 | CUMPLE |
| Busqueda | escritorio | 5 | 0 | 0 | 60.9 | 67.01 | 5/5 | CUMPLE |
| Busqueda | movil | 5 | 0 | 0 | 59.69 | 68.87 | 5/5 | CUMPLE |
| Filtro individual | escritorio | 5 | 0 | 0 | 71.2 | 75.98 | 5/5 | CUMPLE |
| Filtro individual | movil | 5 | 0 | 0 | 69.77 | 74.06 | 5/5 | CUMPLE |
| Filtros combinados | escritorio | 5 | 0 | 0 | 119.1 | 129.27 | 5/5 | CUMPLE |
| Filtros combinados | movil | 5 | 0 | 0 | 121.18 | 151.44 | 5/5 | CUMPLE |
| Detalle de pelicula | escritorio | 5 | 0 | 0 | 167.66 | 176.37 | — | MEDIDO_SIN_UMBRAL |
| Detalle de pelicula | movil | 5 | 0 | 0 | 179.83 | 194.98 | — | MEDIDO_SIN_UMBRAL |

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
