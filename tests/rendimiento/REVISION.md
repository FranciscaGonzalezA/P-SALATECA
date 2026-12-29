# Revisión de pruebas — 8 de noviembre de 2026

Se corrigió el ejecutor y se ejecutaron dos tandas completas contra el sitio público
con Edge headless: cinco iteraciones, cinco escenarios y dos tamaños de pantalla.
El CSV original de Descargas se conserva sin cambios.

| Evidencia | OK | Error | No ejecutado |
|---|---:|---:|---:|
| CSV original | 13 | 0 | 37 |
| Primera tanda corregida (`resultados_corregidos/mediciones.csv`) | 49 | 1 | 0 |
| Segunda tanda (`resultados_verificacion/mediciones.csv`) | 35 | 3 | 12 |

En la primera tanda, el filtro individual móvil de la iteración 2 agotó la espera
de respuesta de 12 segundos. Las otras 49 ejecuciones fueron verificables; las 39
con límite definido estuvieron bajo ese límite. Diez mediciones de detalle no
tienen umbral de aceptación en el protocolo original.

En la segunda tanda, escritorio completó los 25 casos. Móvil completó las primeras
dos iteraciones, pero falló la carga en las últimas tres, bloqueando sus doce
interacciones dependientes. El diagnóstico registra `net::ERR_FAILED` en solicitudes
a `https://api.rpayweb.cl/api/v1/cartelera`, `/salas` y `/generos`, junto con una
pantalla real de error. No corresponde marcar esas pruebas como aprobadas.

Los `401` de `/auth/me` corresponden a la comprobación de sesión sin iniciar sesión;
no se interpretan como fallo del catálogo. Las cancelaciones `ERR_ABORTED` también
pueden ocurrir normalmente al desmontar componentes React.

## Correcciones aplicadas

El ejecutor usa los ID reales de los filtros, abre el panel móvil, valida tarjetas
exactas y comprueba consulta, HTTP y resultado renderizado. Restablece filtros sin
recargar Inicio en cada escenario, admite resultados vacíos verificables y usa sala
y género de una película disponible para los casos positivos. Véase `README.md`.

También se corrigió `backend/src/app.js`: CORS se procesa antes del limitador de
peticiones. Antes, las respuestas 429 carecían de los encabezados necesarios para
que el frontend en otro origen pudiera leerlas. Se amplió `backend/src/app.test.ts`:
la nueva comprobación falló antes del cambio y pasó después. La suite completa del
backend pasó: **32 pruebas en 5 archivos**.

## Pendiente en el servidor publicado

La corrección del backend es local y no se ha desplegado. No se modificó la cuota
de peticiones. Los fallos observados en el sitio son compatibles con un problema
de red/CORS/servidor; no se dispone de un HTTP 429 observado para atribuirles con
certeza el defecto local. Se requiere desplegar por el procedimiento habitual y
contrastar los registros del servidor con nuevas mediciones para cerrar esa causa.

Las dos tandas se conservan completas: la primera no sustituye ni invalida los
fallos de la segunda. No se acredita estabilidad completa del sitio publicado.
