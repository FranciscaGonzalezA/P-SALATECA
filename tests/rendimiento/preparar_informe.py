"""Convierte la evidencia de una tanda en tablas y análisis para el informe."""
import csv
import json
from collections import Counter
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'resultados_informe_20261108'
summary = json.loads((OUT / 'resumen.json').read_text(encoding='utf-8'))
diag = json.loads((OUT / 'diagnostico_dom.json').read_text(encoding='utf-8'))
with (OUT / 'mediciones.csv').open(encoding='utf-8-sig', newline='') as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 50
assert len({(r['escenario'], r['dispositivo'], r['iteracion']) for r in rows}) == 50
counts = Counter(r['estado'] for r in rows)
bounded = [r for r in rows if r['limite_ms']]
passed = sum(r['cumple'] == 'SI' for r in bounded)
valid_bounded = sum(r['estado'] == 'OK' for r in bounded)

def number(value):
    return '—' if value is None else f'{value:.2f}'.replace('.', ',')

def table(headers, values):
    return ['| ' + ' | '.join(headers) + ' |', '| ' + ' | '.join(['---'] * len(headers)) + ' |'] + [
        '| ' + ' | '.join(str(v).replace('\n', ' ').replace('|', '/') for v in row) + ' |' for row in values]

when = datetime.fromisoformat(summary['fecha_utc']).astimezone(timezone(timedelta(hours=-3)))
lines = ['# Evaluación de rendimiento y ejecución de pruebas de Salateca', '',
         f'Fecha de finalización: {when:%d-%m-%Y %H:%M:%S} (America/Santiago, UTC−3).', '',
         '## 1. Método', '',
         f'Se ejecutó el script corregido contra {summary["url"]}, con Microsoft Edge 157.0.4341.42 '
         'en modo headless, mediante Playwright 1.64.1 en Windows. Se realizaron cinco repeticiones '
         'de cinco escenarios en dos tamaños de pantalla: escritorio (1366 × 768) y móvil (390 × 844), '
         'para un total de 50 casos planificados. La vista móvil es una emulación de tamaño, no un teléfono físico.', '',
         'La carga incluye navegación desde Inicio y aparición de tarjetas. Búsqueda y filtros verifican '
         'los parámetros de la petición, HTTP 200 y correspondencia entre los identificadores de la API y '
         'las tarjetas finales. Se busca «Vida»; la sala y el género se eligen de una película disponible. '
         'Los filtros combinados suman dos interacciones verificadas. El detalle requiere un título visible.', '',
         'Se mantiene la caché dentro de cada dispositivo y se abre una página nueva por iteración. '
         'La pausa de 1200 ms y la preparación de cada escenario quedan fuera de su medición. Los tiempos '
         'incluyen la espera del verificador; no son tiempos SQL, LCP ni una prueba de concurrencia. '
         'Los umbrales provienen del protocolo original; no se añadieron criterios nuevos.', '',
         '## 2. Resumen de ejecución', '']
overview = []
for dev in ('escritorio', 'movil'):
    subset = [r for r in rows if r['dispositivo'] == dev]
    c = Counter(r['estado'] for r in subset)
    overview.append([dev, len(subset), c['OK'], c['ERROR'], c['NO_EJECUTADO'], number(100*c['OK']/len(subset))+' %'])
overview.append(['Total', len(rows), counts['OK'], counts['ERROR'], counts['NO_EJECUTADO'], number(100*counts['OK']/len(rows))+' %'])
lines += table(['Entorno','Planificadas','OK','Errores','No ejecutadas','Ejecución verificable'], overview)
lines += ['', 'OK indica ejecución verificada, no necesariamente cumplimiento de tiempo. Las pruebas bloqueadas '
          'se contabilizan sobre el total planificado y no se sustituyen por cero milisegundos.', '',
          '## 3. Tiempos y cumplimiento', '']
detail = []
for s in summary['resultados']:
    subset = [r for r in rows if r['escenario'] == s['escenario'] and r['dispositivo'] == s['dispositivo']]
    values = [float(r['duracion_ms']) for r in subset if r['estado'] == 'OK']
    assert len(values) == s['ok']
    if values:
        assert abs(sum(values)/len(values) - s['promedio_ms']) <= 0.011
    detail.append([s['escenario'],s['dispositivo'],f"{s['ok']}/5",s['errores'],s['no_ejecutado'],number(s['promedio_ms']),number(s['mediana_ms']),number(s['p95_ms']),number(s['max_ms']),s['limite_ms'] or 'Sin umbral',s['estado']])
lines += table(['Escenario','Entorno','OK/plan','Error','Omitida','Media ms','Mediana ms','P95 ms','Máximo ms','Límite ms','Evaluación'], detail)
lines += ['', 'Los estadísticos incluyen únicamente ejecuciones OK. P95 se calcula por interpolación lineal; '
          'con cinco o menos observaciones es descriptivo y no permite estimar de forma robusta el comportamiento de producción. '
          'NO_EVALUADO significa que faltan mediciones válidas para acreditar el escenario completo. '
          'MEDIDO_SIN_UMBRAL significa que se verificó el detalle, pero no existe límite temporal para aprobarlo.', '',
          f'De los {len(bounded)} casos planificados con umbral, {passed} acreditaron cumplimiento '
          f'({number(100*passed/len(bounded))} % del total). Se obtuvieron {valid_bounded} mediciones válidas '
          'en ese grupo. Los diez casos restantes corresponden a detalle sin umbral.', '',
          '## 4. Incidencias', '']
errors = [r for r in rows if r['estado'] == 'ERROR']
if errors:
    lines += table(['Entorno','Iteración','Escenario','Evidencia'], [[r['dispositivo'],r['iteracion'],r['escenario'],r['detalle']] for r in errors])
else:
    lines += ['No se registraron errores de escenario en esta tanda.']
failures = Counter((r['failure'], r['url'].split('?')[0]) for r in diag.get('request_failures', []) if r['failure'] != 'net::ERR_ABORTED')
if failures:
    lines += ['', 'Fallos de red observados (excluyendo cancelaciones ERR_ABORTED):', '']
    lines += table(['Fallo','Recurso','Cantidad'], [[failure,url,n] for (failure,url),n in failures.items()])
lines += ['', 'Los HTTP 401 de /auth/me pueden corresponder a la consulta de sesión anónima. Las cancelaciones '
          'ERR_ABORTED pueden ser consecuencia de la navegación o desmontaje de componentes; por sí solas no '
          'demuestran una caída de la API. Un timeout no identifica por sí mismo su causa: puede requerir '
          'correlación con registros del servidor.', '', '## 5. Pruebas automáticas locales', '']
lines += table(['Conjunto','Archivos','Pruebas aprobadas','Fallos'], [['Backend (Vitest 4.1.10)',5,32,0]])
lines += ['', 'La suite se ejecutó de nuevo en esta revisión. Incluye la regresión que exige encabezados CORS '
          'en la respuesta HTTP 429. La corrección local coloca CORS antes del limitador. Este resultado no '
          'demuestra que el servidor publicado tenga desplegada esa corrección.', '',
          '## 6. Comparación con las tandas anteriores', '']
comparison = [['CSV original',13,0,37],['Primera tanda corregida',49,1,0],['Segunda tanda de verificación',35,3,12],['Tanda actual',counts['OK'],counts['ERROR'],counts['NO_EJECUTADO']]]
lines += table(['Tanda (50 casos cada una)','OK','Errores','No ejecutadas'],comparison)
lines += ['', 'La comparación describe cobertura de ejecución, no una mejora causal de rendimiento: cambiaron '
          'los selectores, la validación y la preparación de los escenarios. Las tandas se mantienen separadas; '
          'no se elige la mejor para ocultar fallos ni se mezclan sus percentiles.', '',
          '## 7. Análisis para incorporar al informe', '',
          f'«La evaluación actual de Salateca permitió verificar {counts["OK"]} de 50 casos '
          f'({number(100*counts["OK"]/50)} %), con {counts["ERROR"]} errores y {counts["NO_EJECUTADO"]} '
          'pruebas no ejecutadas. Las correcciones del instrumento permitieron utilizar los controles reales '
          'de búsqueda y filtrado en ambos tamaños de pantalla. '
          f'Entre los 40 casos sujetos a un límite temporal, {passed} acreditaron cumplimiento. '
          'La apertura del detalle se analizó por separado, debido a la ausencia de un umbral definido. '
          'Las pruebas locales del backend aprobaron sus 32 casos. Estos resultados permiten describir el '
          'comportamiento observado durante la sesión, pero no acreditan por sí solos disponibilidad continua '
          'ni capacidad bajo carga concurrente.»', '',
          '## 8. Limitaciones y evidencia', '',
          'La velocidad de red, la carga del servidor, la versión desplegada y el volumen total de registros '
          'no se controlaron. No se emplearon usuarios concurrentes ni dispositivos móviles físicos. '
          'La corrección CORS local no se desplegó como parte de esta ejecución. Se recomienda contrastar '
          'incidencias con los registros de la API y repetir con condiciones controladas antes de acreditar '
          'estabilidad operativa.', '',
          '- Fuente de esta tanda: `mediciones.csv`, `resumen.json`, `diagnostico_dom.json` y capturas PNG en esta carpeta.',
          '- Antecedentes: `../REVISION.md`, `../resultados_corregidos/` y `../resultados_verificacion/`.',
          '- Ejecutores y configuración: `../pruebas_rendimiento.py`, `../config_pruebas.json` y `../requirements.txt`.', '']
(OUT/'analisis_para_informe.md').write_text('\n'.join(lines),encoding='utf-8')
print(json.dumps({'counts':dict(counts),'bounded_passed':passed,'bounded_valid':valid_bounded,'report':str(OUT/'analisis_para_informe.md')},ensure_ascii=True))
