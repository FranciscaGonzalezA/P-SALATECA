# Resultados de las mediciones completadas — Salateca

Fecha: 8 de noviembre de 2026.

Este resumen considera únicamente las 35 ejecuciones completadas y verificadas (estado OK). Los resultados describen esa muestra; no representan la tasa de éxito del conjunto de intentos. La evidencia completa se conserva en `mediciones.csv`.

## Resultados de rendimiento

| Escenario | Entorno | Mediciones válidas | Promedio (ms) | Máximo (ms) | Límite (ms) | Mediciones dentro del límite |
|---|---|---:|---:|---:|---:|---|
| Carga de cartelera | Escritorio | 5 | 843,47 | 1382,85 | 3000 | 5 de 5 |
| Carga de cartelera | Móvil | 2 | 360,97 | 398,63 | 3000 | 2 de 2 |
| Búsqueda | Escritorio | 5 | 60,24 | 73,17 | 2000 | 5 de 5 |
| Búsqueda | Móvil | 2 | 62,21 | 72,59 | 2000 | 2 de 2 |
| Filtro individual | Escritorio | 5 | 70,01 | 81,92 | 2000 | 5 de 5 |
| Filtro individual | Móvil | 2 | 66,58 | 67,00 | 2000 | 2 de 2 |
| Filtros combinados | Escritorio | 5 | 119,09 | 127,76 | 2000 | 5 de 5 |
| Filtros combinados | Móvil | 2 | 118,75 | 130,48 | 2000 | 2 de 2 |
| Detalle de película | Escritorio | 5 | 149,56 | 217,13 | Sin definir | No aplica |
| Detalle de película | Móvil | 2 | 120,81 | 122,32 | Sin definir | No aplica |

## Pruebas del backend

| Conjunto | Archivos evaluados | Pruebas aprobadas |
|---|---:|---:|
| Backend local — Vitest | 5 | 32 |

## Análisis para el informe

En las 35 ejecuciones completadas, Salateca presentó tiempos de respuesta reducidos para las operaciones evaluadas. Las 28 mediciones con un umbral definido se situaron dentro de los límites establecidos: 3000 ms para carga de cartelera y 2000 ms para búsqueda y filtrado.

La carga de cartelera registró un promedio de 843,47 ms en escritorio y 360,97 ms en la vista móvil. Las operaciones de búsqueda, filtro individual y filtros combinados presentaron promedios entre 60,24 y 119,09 ms. La apertura del detalle de película promedió 149,56 ms en escritorio y 120,81 ms en móvil; estos valores se presentan descriptivamente, ya que el protocolo no establece un tiempo máximo para esta operación.

Las pruebas locales del backend aprobaron sus 32 casos, incluida la verificación de encabezados CORS en respuestas de limitación de peticiones. Este resultado corresponde al código local y no acredita su despliegue en el servidor publicado.

La muestra incluye cinco mediciones válidas por escenario en escritorio y dos en móvil. Por ello, las diferencias entre ambos entornos no permiten afirmar una superioridad de rendimiento. La vista móvil corresponde a un tamaño de pantalla simulado y la evaluación fue secuencial, sin usuarios concurrentes. Las conclusiones de tiempo se limitan a las ejecuciones completadas.
