# Evaluación de rendimiento y ejecución de pruebas de Salateca

Fecha de finalización: 08-11-2026 11:57:15 (America/Santiago, UTC−3).

## 1. Método

Se ejecutó el script corregido contra https://salateca.rpayweb.cl/, con Microsoft Edge 157.0.4341.42 en modo headless, mediante Playwright 1.64.1 en Windows. Se realizaron cinco repeticiones de cinco escenarios en dos tamaños de pantalla: escritorio (1366 × 768) y móvil (390 × 844), para un total de 50 casos planificados. La vista móvil es una emulación de tamaño, no un teléfono físico.

La carga incluye navegación desde Inicio y aparición de tarjetas. Búsqueda y filtros verifican los parámetros de la petición, HTTP 200 y correspondencia entre los identificadores de la API y las tarjetas finales. Se busca «Vida»; la sala y el género se eligen de una película disponible. Los filtros combinados suman dos interacciones verificadas. El detalle requiere un título visible.

Se mantiene la caché dentro de cada dispositivo y se abre una página nueva por iteración. La pausa de 1200 ms y la preparación de cada escenario quedan fuera de su medición. Los tiempos incluyen la espera del verificador; no son tiempos SQL, LCP ni una prueba de concurrencia. Los umbrales provienen del protocolo original; no se añadieron criterios nuevos.

## 2. Resumen de ejecución

| Entorno | Planificadas | OK | Errores | No ejecutadas | Ejecución verificable |
| --- | --- | --- | --- | --- | --- |
| escritorio | 25 | 25 | 0 | 0 | 100,00 % |
| movil | 25 | 10 | 3 | 12 | 40,00 % |
| Total | 50 | 35 | 3 | 12 | 70,00 % |

OK indica ejecución verificada, no necesariamente cumplimiento de tiempo. Las pruebas bloqueadas se contabilizan sobre el total planificado y no se sustituyen por cero milisegundos.

## 3. Tiempos y cumplimiento

| Escenario | Entorno | OK/plan | Error | Omitida | Media ms | Mediana ms | P95 ms | Máximo ms | Límite ms | Evaluación |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Carga de cartelera | escritorio | 5/5 | 0 | 0 | 843,47 | 670,43 | 1381,56 | 1382,85 | 3000 | CUMPLE |
| Carga de cartelera | movil | 2/5 | 3 | 0 | 360,97 | 360,97 | 394,86 | 398,63 | 3000 | NO_EVALUADO |
| Busqueda | escritorio | 5/5 | 0 | 0 | 60,24 | 52,90 | 72,50 | 73,17 | 2000 | CUMPLE |
| Busqueda | movil | 2/5 | 0 | 3 | 62,21 | 62,21 | 71,55 | 72,59 | 2000 | NO_EVALUADO |
| Filtro individual | escritorio | 5/5 | 0 | 0 | 70,01 | 63,87 | 81,10 | 81,92 | 2000 | CUMPLE |
| Filtro individual | movil | 2/5 | 0 | 3 | 66,58 | 66,58 | 66,96 | 67,00 | 2000 | NO_EVALUADO |
| Filtros combinados | escritorio | 5/5 | 0 | 0 | 119,09 | 119,51 | 126,43 | 127,76 | 2000 | CUMPLE |
| Filtros combinados | movil | 2/5 | 0 | 3 | 118,75 | 118,75 | 129,31 | 130,48 | 2000 | NO_EVALUADO |
| Detalle de pelicula | escritorio | 5/5 | 0 | 0 | 149,56 | 135,81 | 201,40 | 217,13 | Sin umbral | MEDIDO_SIN_UMBRAL |
| Detalle de pelicula | movil | 2/5 | 0 | 3 | 120,81 | 120,81 | 122,17 | 122,32 | Sin umbral | NO_EVALUADO |

Los estadísticos incluyen únicamente ejecuciones OK. P95 se calcula por interpolación lineal; con cinco o menos observaciones es descriptivo y no permite estimar de forma robusta el comportamiento de producción. NO_EVALUADO significa que faltan mediciones válidas para acreditar el escenario completo. MEDIDO_SIN_UMBRAL significa que se verificó el detalle, pero no existe límite temporal para aprobarlo.

De los 40 casos planificados con umbral, 28 acreditaron cumplimiento (70,00 % del total). Se obtuvieron 28 mediciones válidas en ese grupo. Los diez casos restantes corresponden a detalle sin umbral.

## 4. Incidencias

| Entorno | Iteración | Escenario | Evidencia |
| --- | --- | --- | --- |
| movil | 2 | Carga de cartelera | Error real de cartelera: No pudimos cargar la cartelera  La cartelera no está disponible en este momento. Inténtalo nuevamente en unos minutos.  Reintentar |
| movil | 3 | Carga de cartelera | Timeout 12000ms exceeded while waiting for event "response" |
| movil | 4 | Carga de cartelera | Timeout 12000ms exceeded while waiting for event "response" |

Fallos de red observados (excluyendo cancelaciones ERR_ABORTED):

| Fallo | Recurso | Cantidad |
| --- | --- | --- |
| net::ERR_FAILED | https://api.rpayweb.cl/api/v1/salas | 3 |
| net::ERR_FAILED | https://api.rpayweb.cl/api/v1/cartelera | 5 |
| net::ERR_FAILED | https://api.rpayweb.cl/api/v1/generos | 3 |
| net::ERR_FAILED | https://api.rpayweb.cl/api/v1/auth/me | 4 |

Los HTTP 401 de /auth/me pueden corresponder a la consulta de sesión anónima. Las cancelaciones ERR_ABORTED pueden ser consecuencia de la navegación o desmontaje de componentes; por sí solas no demuestran una caída de la API. Un timeout no identifica por sí mismo su causa: puede requerir correlación con registros del servidor.

## 5. Pruebas automáticas locales

| Conjunto | Archivos | Pruebas aprobadas | Fallos |
| --- | --- | --- | --- |
| Backend (Vitest 4.1.10) | 5 | 32 | 0 |

La suite se ejecutó de nuevo en esta revisión. Incluye la regresión que exige encabezados CORS en la respuesta HTTP 429. La corrección local coloca CORS antes del limitador. Este resultado no demuestra que el servidor publicado tenga desplegada esa corrección.

## 6. Comparación con las tandas anteriores

| Tanda (50 casos cada una) | OK | Errores | No ejecutadas |
| --- | --- | --- | --- |
| CSV original | 13 | 0 | 37 |
| Primera tanda corregida | 49 | 1 | 0 |
| Segunda tanda de verificación | 35 | 3 | 12 |
| Tanda actual | 35 | 3 | 12 |

La comparación describe cobertura de ejecución, no una mejora causal de rendimiento: cambiaron los selectores, la validación y la preparación de los escenarios. Las tandas se mantienen separadas; no se elige la mejor para ocultar fallos ni se mezclan sus percentiles.

## 7. Análisis para incorporar al informe

«La evaluación actual de Salateca permitió verificar 35 de 50 casos (70,00 %), con 3 errores y 12 pruebas no ejecutadas. Las correcciones del instrumento permitieron utilizar los controles reales de búsqueda y filtrado en ambos tamaños de pantalla. Entre los 40 casos sujetos a un límite temporal, 28 acreditaron cumplimiento. La apertura del detalle se analizó por separado, debido a la ausencia de un umbral definido. Las pruebas locales del backend aprobaron sus 32 casos. Estos resultados permiten describir el comportamiento observado durante la sesión, pero no acreditan por sí solos disponibilidad continua ni capacidad bajo carga concurrente.»

## 8. Limitaciones y evidencia

La velocidad de red, la carga del servidor, la versión desplegada y el volumen total de registros no se controlaron. No se emplearon usuarios concurrentes ni dispositivos móviles físicos. La corrección CORS local no se desplegó como parte de esta ejecución. Se recomienda contrastar incidencias con los registros de la API y repetir con condiciones controladas antes de acreditar estabilidad operativa.

- Fuente de esta tanda: `mediciones.csv`, `resumen.json`, `diagnostico_dom.json` y capturas PNG en esta carpeta.
- Antecedentes: `../REVISION.md`, `../resultados_corregidos/` y `../resultados_verificacion/`.
- Ejecutores y configuración: `../pruebas_rendimiento.py`, `../config_pruebas.json` y `../requirements.txt`.
