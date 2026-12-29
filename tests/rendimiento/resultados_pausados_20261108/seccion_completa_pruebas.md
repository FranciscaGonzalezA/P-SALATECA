# Pruebas y validación del sistema Salateca

## 1. Objetivo

Evaluar el funcionamiento y el tiempo de respuesta de los principales flujos públicos de Salateca: carga de cartelera, búsqueda, filtros y consulta del detalle de una película. Complementar esta evaluación con las pruebas automáticas locales del backend.

## 2. Entorno y metodología

Las pruebas se ejecutaron el 8 de noviembre de 2026 sobre https://salateca.rpayweb.cl/, mediante Python, Playwright 1.64.1 y Microsoft Edge 157.0.4341.42 en modo headless sobre Windows. Se utilizaron ventanas de 1366 × 768 píxeles para escritorio y 390 × 844 para la vista móvil. Esta última representa un tamaño de pantalla simulado, no un teléfono físico.

Se planificaron cinco repeticiones de cada escenario por entorno: 5 escenarios × 5 repeticiones × 2 entornos = 50 casos. Las pruebas fueron secuenciales y no modificaron datos del sistema. Se conservó la caché dentro de cada entorno y se abrió una página nueva por repetición.

El perfil ajustado introdujo pausas de 8 segundos antes de cada repetición y de 3 segundos entre escenarios. Estas pausas y el restablecimiento de filtros se excluyeron del cronómetro. La medición comenzó al ejecutar la acción y terminó tras su verificación. En filtros combinados se sumaron los tiempos de las dos interacciones. La carga de cartelera incluyó la navegación desde Inicio; no equivale a una medición de LCP.

## 3. Casos y criterios de aceptación

| ID | Escenario | Verificación | Criterio temporal |
| --- | --- | --- | --- |
| P01 | Carga de cartelera | Navegación desde Inicio, respuesta de catálogo HTTP 200 y tarjeta visible | ≤ 3000 ms |
| P02 | Búsqueda | Consulta «Vida» y correspondencia entre resultados de la API y tarjetas | ≤ 2000 ms |
| P03 | Filtro individual | Selección de sala disponible y resultados correspondientes | ≤ 2000 ms |
| P04 | Filtros combinados | Aplicación de sala y género; verificación de ambas respuestas | ≤ 2000 ms en la suma de ambas acciones |
| P05 | Detalle de película | Apertura de ficha con título visible | Medición descriptiva; sin umbral |

Los límites de 3000 y 2000 ms provienen del protocolo de pruebas existente. No se definió un límite nuevo para el detalle. Un resultado vacío solo se considera verificado si la API devuelve una lista vacía y la interfaz muestra el estado correspondiente, sin indicadores de carga o error.

## 4. Ajustes del instrumento de prueba

Se corrigieron los selectores de filtros para utilizar los identificadores reales de sala y género, se incorporó la apertura del panel en móvil y se restringió la selección a tarjetas completas del catálogo. Las búsquedas y filtros verifican tanto la consulta enviada como los identificadores de las tarjetas renderizadas frente a la respuesta de la API.

Además, se distinguió la respuesta del catálogo completo de la consulta de películas destacadas de Inicio, porque ambas utilizan la misma ruta API. Se introdujeron pausas para reducir la frecuencia de solicitudes, sin modificar el límite del servidor ni realizar reintentos que sustituyan resultados fallidos.

La corrección local del backend sitúa CORS antes del limitador de peticiones para que el frontend pueda leer respuestas HTTP 429. Esta corrección no fue desplegada durante la evaluación.

## 5. Resultados de rendimiento

| Escenario | Entorno | n válido | Media (ms) | Mediana (ms) | Máximo (ms) | Límite (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| Carga de cartelera | Escritorio | 5 | 409,15 | 365,03 | 511,28 | 3000 |
| Carga de cartelera | Móvil | 5 | 444,92 | 393,28 | 654,85 | 3000 |
| Busqueda | Escritorio | 5 | 60,90 | 62,84 | 68,02 | 2000 |
| Busqueda | Móvil | 5 | 59,69 | 59,13 | 71,13 | 2000 |
| Filtro individual | Escritorio | 5 | 71,20 | 71,45 | 76,21 | 2000 |
| Filtro individual | Móvil | 5 | 69,77 | 71,19 | 74,59 | 2000 |
| Filtros combinados | Escritorio | 5 | 119,10 | 120,91 | 130,95 | 2000 |
| Filtros combinados | Móvil | 5 | 121,18 | 114,01 | 159,83 | 2000 |
| Detalle de pelicula | Escritorio | 5 | 167,66 | 169,75 | 177,08 | Sin umbral |
| Detalle de pelicula | Móvil | 5 | 179,83 | 172,02 | 196,04 | Sin umbral |

Fuente: mediciones reales de `mediciones.csv` y agregados de `resumen.json`, contenidos en la misma carpeta. La columna n válido indica cuántas observaciones respaldan cada estadístico. Los promedios se recalcularon a partir de esta nueva tanda; no se sustituyeron por promedios históricos.

La tanda ajustada completó los 50 casos sin errores ni omisiones. Las 40 mediciones sujetas a un umbral estuvieron dentro del límite establecido.

## 6. Pruebas automáticas del backend

| Alcance | Archivos de prueba | Casos aprobados | Fallos |
|---|---:|---:|---:|
| Backend local, Vitest 4.1.10 | 5 | 32 | 0 |

La suite fue ejecutada en esta revisión del 8 de noviembre. Incluye comprobaciones operativas de la API, administración de películas, cambios de funciones y recuperación. La regresión CORS exige que las respuestas de limitación de peticiones mantengan los encabezados para el origen permitido. El resultado describe el código local; no demuestra que ese cambio esté desplegado.

## 7. Análisis y discusión

La evaluación diferencia la corrección del instrumento, el tiempo de respuesta y la estabilidad del servicio. Los ajustes permitieron comprobar los controles reales de la interfaz y evitar confundir solicitudes simultáneas de Inicio y Cartelera. Las pausas representan una condición de menor frecuencia de solicitudes y deben conservarse al reproducir esta tanda.

La tanda ajustada completó los 50 casos sin errores ni omisiones. Las 40 mediciones sujetas a un umbral estuvieron dentro del límite establecido. La apertura del detalle se informa por separado porque su protocolo carece de un umbral temporal. Los tiempos corresponden a la respuesta observada por el navegador e incluyen la espera de verificación, no al tiempo interno de SQL o de la API de forma aislada.

Los resultados anteriores permanecen como antecedentes: la tanda previa obtuvo 35 casos verificados, 3 errores de carga y 12 casos bloqueados. El resultado de una ejecución pausada no invalida esas incidencias ni prueba que se haya corregido su causa en producción. Para determinarla se requiere correlación con los registros del servidor; los errores de red por sí solos no demuestran que se activó el límite de peticiones.

## 8. Alcance de las conclusiones

La evaluación utiliza una muestra pequeña y secuencial, sin controlar la velocidad de red, la carga externa del servidor ni la versión desplegada. No mide concurrencia, seguridad integral, accesibilidad, experiencia con participantes ni comportamiento en teléfonos físicos. Por ello, sus resultados permiten describir los flujos y tiempos observados bajo las condiciones indicadas, pero no acreditar disponibilidad continua o capacidad máxima del servicio.

Los resultados de esta sección provienen de ejecuciones reales. No se generaron ni incorporaron tiempos simulados.
