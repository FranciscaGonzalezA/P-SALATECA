# Pruebas públicas de rendimiento

Versión corregida del ejecutor `salateca_pruebas_v3`. Conserva los escenarios,
los límites de 3000 ms para carga y 2000 ms para búsqueda/filtros, y el CSV de salida.
No modifica datos del sitio ni requiere iniciar sesión.

## Ejecutar

Con Python y Microsoft Edge instalados:

```powershell
python -m pip install -r tests/rendimiento/requirements.txt
python tests/rendimiento/pruebas_rendimiento.py --canal msedge --repeticiones 5 --salida tests/rendimiento/resultados_corregidos
```

Alternativamente, ejecutar `python -m playwright install chromium` y omitir `--canal`.
La URL y las pausas se configuran en `config_pruebas.json`.

Para repetir con menor frecuencia de solicitudes:

```powershell
python tests/rendimiento/pruebas_rendimiento.py --config tests/rendimiento/config_pruebas_pausadas.json --canal msedge --repeticiones 5 --salida tests/rendimiento/resultados_pausados
```

Este perfil espera 8 segundos antes de cada iteración y 3 segundos entre escenarios,
fuera del cronómetro. Es una condición de prueba distinta de la tanda original y
no debe usarse para afirmar que se corrigió la capacidad del servidor. El ejecutor
también distingue la respuesta de cartelera completa de la consulta de destacados
de Inicio, que comparte la ruta API.

## Correcciones

- Filtros reales: `#catalog-venue` y `#catalog-genre`; el sitio no usa los nombres
  de campo supuestos por la versión original.
- Apertura del panel de filtros en móvil antes de interactuar con el buscador.
- Tarjetas exactas dentro de `.catalog-page`, sin confundir partes de una tarjeta
  con tarjetas completas mediante `[class*='movie-card']`.
- Validación de parámetros de consulta, respuesta HTTP 200 e identificadores de
  las tarjetas renderizadas. Un resultado vacío requiere el mensaje correspondiente.
- Los filtros positivos usan sala y género de una película del listado actual.
- Limpieza de filtros entre escenarios sin recargar Inicio y sus peticiones en cada
  acción; pausa configurable de 1200 ms fuera de la medición. No se desactiva la
  protección del servidor ni se ocultan errores mediante reintentos.
- El detalle requiere contenido visible con título, no solamente cambio de URL.
- `diagnostico_dom.json` registra respuestas HTTP fallidas si las hay.

## Interpretación

`OK` significa ejecución verificable. `cumple` evalúa además el tiempo máximo.
El detalle no tiene límite definido: puede ser `OK` y `NO_EVALUADO` en la columna
`cumple`; el resumen lo distingue como `MEDIDO_SIN_UMBRAL`. No se inventa un umbral.

Los tiempos incluyen la espera de verificación desde la acción; filtros combinados
suma dos interacciones verificadas. El panel móvil se abre antes de empezar a medir.
Son pruebas secuenciales en navegador, con viewport móvil (no teléfono físico), no
una prueba de carga concurrente ni tiempos SQL. Cinco muestras son descriptivas.

El CSV original no incluye códigos HTTP; sus fallos tardíos de carga no permiten
afirmar retrospectivamente que hubo un límite de peticiones. El nuevo diagnóstico
permite distinguir ese caso de otros errores del servicio.
