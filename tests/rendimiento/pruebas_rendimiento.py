"""Pruebas no destructivas de interfaz pública de Salateca.

No se considera aprobada una interacción si no se confirma un cambio observable.
No mide directamente el tiempo SQL/API: mide la respuesta visible para el usuario.
"""
import argparse
import csv
import json
import math
import statistics
import shutil
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse, parse_qs

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
SCENARIOS = [('Carga de cartelera', 3000), ('Busqueda', 2000),
             ('Filtro individual', 2000), ('Filtros combinados', 2000),
             ('Detalle de pelicula', None)]


def percentile(vals, percent):
    vals = sorted(vals)
    if not vals:
        return None
    p = (len(vals) - 1) * percent / 100
    lo, hi = math.floor(p), math.ceil(p)
    return vals[lo] + (vals[hi] - vals[lo]) * (p - lo)


def available(page, selectors):
    for css in selectors:
        try:
            loc = page.locator(css).first
            if loc.count() > 0 and loc.is_visible(timeout=250):
                return loc, css
        except Exception:
            continue
    return None, None


def safe_snapshot(page):
    """Observable public result; never capture credentials or user input."""
    return page.evaluate('''({cards, results}) => {
        const list = (sel) => {
          try {return [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && e.getAttribute('aria-hidden') !== 'true')} catch {return []}
        };
        for (const sel of cards) {
          const els = list(sel);
          if (els.length) return {source: sel, count: els.length,
            text: els.map(e => (e.innerText || '').trim().slice(0,120)).join('|').slice(0,3000)};
        }
        for (const sel of results) {
          const els = list(sel);
          if (els.length) return {source: sel, count: els.length,
            text: els.map(e => (e.innerText || '').trim().slice(0,120)).join('|').slice(0,3000)};
        }
        return {source:'',count:0,text:''};
    }''', {'cards': page.config['selectores']['tarjetas'], 'results': page.config['selectores']['resultados']})


def wait_for_change(page, prior, timeout_ms):
    """Require changed rendered listing, not just a fixed sleep."""
    end = time.perf_counter() + timeout_ms / 1000
    while time.perf_counter() < end:
        current = safe_snapshot(page)
        if current['source'] and (current['count'], current['text']) != (prior['count'], prior['text']):
            return current
        page.wait_for_timeout(70)
    raise AssertionError('No se observo cambio verificable en los resultados; puede ser una consulta sin coincidencias o falta configurar selectores')


def diagnostic(page):
    return page.evaluate('''() => ({url:location.href,title:document.title,
       inputs:[...document.querySelectorAll('input')].map(e=>({type:e.type,placeholder:e.placeholder,name:e.name,aria:e.getAttribute('aria-label'),outer:e.outerHTML.slice(0,260)})).slice(0,40),
       selects:[...document.querySelectorAll('select')].map(e=>({outer:e.outerHTML.slice(0,450)})).slice(0,30),
       buttons:[...document.querySelectorAll('button')].map(e=>({text:(e.innerText||'').slice(0,70),outer:e.outerHTML.slice(0,240)})).slice(0,60),
       links:[...document.querySelectorAll('a')].map(e=>({text:(e.innerText||'').slice(0,60),href:e.getAttribute('href')})).slice(0,50)
    })''')


def record(rows, scenario, device, iteration, threshold, status, ms=None, note=''):
    rows.append({'escenario':scenario,'dispositivo':device,'iteracion':iteration,
                 'estado':status, 'duracion_ms':round(ms,2) if ms is not None else '',
                 'limite_ms':threshold or '',
                 'cumple': ('SI' if ms <= threshold else 'NO') if status == 'OK' and threshold else 'NO_EVALUADO',
                 'detalle':note[:650]})


def open_catalog(page, cfg):
    """Ir desde Inicio a la vista Cartelera antes de localizar sus controles."""
    targets = ["button.catalog-shortcut", "button.primary-button", 
               "button:has-text('Ver toda la cartelera')", 
               "button.side-rail-item[aria-label='Cartelera']"]
    page.locator('button.catalog-shortcut').wait_for(state='visible')
    control, selector = available(page, targets)
    if not control:
        raise LookupError('No se encontro el acceso a la vista Cartelera desde Inicio')
    control.click(timeout=cfg['timeout_ms'])
    # No presumir URL: la navegacion puede funcionar con estado interno de React.
    return selector


def load(page, cfg):
    t = time.perf_counter()
    response = page.goto(cfg['url'], wait_until='domcontentloaded', timeout=cfg['timeout_ms'])
    if response is None or response.status >= 400:
        raise AssertionError(f'HTTP {response.status if response else "sin respuesta"}')
    # Inicio also requests featured movies. Only accept the unfiltered catalog.
    def catalog_response(r):
        url = urlparse(r.url)
        query = parse_qs(url.query)
        return url.path.endswith('/api/v1/cartelera') and not (
            query.keys() & {'orden', 'buscar', 'sala', 'genero', 'fecha', 'horario'})
    with page.expect_response(catalog_response) as pending:
        nav_selector = open_catalog(page, cfg)
    api_response = pending.value
    if api_response.status != 200:
        raise AssertionError(f'API HTTP {api_response.status}: {api_response.url}')
    page.catalog_items = api_response.json().get('data', [])
    loc, css = available(page, cfg['selectores']['tarjetas'])
    if not loc:
        # Wait for React hydration and actual cards (when present).
        end = time.perf_counter() + cfg['timeout_ms']/1000
        while time.perf_counter() < end:
            check_error(page)
            loc, css = available(page, cfg['selectores']['tarjetas'])
            if loc:
                break
            page.wait_for_timeout(120)
    if not loc:
        raise LookupError('No se pudo verificar cartelera renderizada; configurar selectores.tarjetas')
    return (time.perf_counter()-t)*1000, f'{nav_selector} -> {css}'


def fresh(page, cfg):
    page.wait_for_timeout(cfg.get('pausa_escenario_ms', 1200))
    if '/cartelera' not in urlparse(page.url).path:
        load(page, cfg)
    elif parse_qs(urlparse(page.url).query).keys() & {'buscar','sala','genero','fecha','horario'}:
        expose_filters(page)
        apply_catalog(page, cfg, lambda: page.locator('.clear-button').click(), {})


def check_error(page):
    error = page.locator('.catalog-page .error-state')
    if error.count() and error.is_visible():
        raise AssertionError('Error real de cartelera: ' + error.inner_text())


def expose_filters(page):
    if not page.locator('#catalog-search').is_visible():
        page.locator('button.filter-toggle').click()
    page.locator('#catalog-search').wait_for(state='visible')


def apply_catalog(page, cfg, action, expected):
    """Verify the requested query, HTTP result and final rendered list (including empty)."""
    def matches(response):
        url = urlparse(response.url)
        if not url.path.endswith('/api/v1/cartelera'):
            return False
        query = parse_qs(url.query)
        actual = {k: query[k][0] for k in ('buscar','sala','genero','fecha','horario') if k in query}
        return actual == expected
    start = time.perf_counter()
    with page.expect_response(matches, timeout=cfg['timeout_ms']) as pending:
        action()
    response = pending.value
    if response.status != 200:
        raise AssertionError(f'API HTTP {response.status}: {response.url}')
    payload = response.json()
    items = payload.get('data')
    if not isinstance(items, list):
        raise AssertionError('API de cartelera sin lista data')
    page.wait_for_function('''items => {
      const root = document.querySelector('.catalog-page');
      if (!root || root.querySelector('.loading-grid, .error-state')) return false;
      const cards = [...root.querySelectorAll('.movie-card')];
      if (!items.length) return cards.length === 0 && root.innerText.includes('No hay funciones para estos filtros');
      return cards.length === items.length && items.every(item =>
        cards.some(card => [card, ...card.querySelectorAll('a')].some(a =>
          a.href &&
          new URL(a.href).pathname === '/peliculas/' + item.id)));
    }''', arg=items, timeout=cfg['timeout_interaccion_ms'])
    page.catalog_items = items
    return (time.perf_counter()-start)*1000, f'HTTP 200; consulta={expected}; {len(items)} tarjetas verificadas'


def choose_search_text(page, cfg):
    if cfg.get('texto_busqueda'):
        return cfg['texto_busqueda']
    # Searches can be selected manually via config to ensure a real change.
    return ''


def search(page, cfg):
    expose_filters(page)
    element, css = available(page,cfg['selectores']['busqueda'])
    if not element:
        raise LookupError('Buscador no localizado')
    term = choose_search_text(page,cfg)
    if not term:
        raise LookupError('Definir texto_busqueda (un texto que cambie los resultados)')
    return apply_catalog(page, cfg, lambda: element.fill(term), {'buscar': term})


def find_filters(page,cfg):
    found=[]
    for candidate in cfg['selectores']['filtros']:
        loc,css=available(page,[candidate])
        if not loc: continue
        try:
            if loc.evaluate('(e)=>e.tagName.toLowerCase()') != 'select': continue
            opts=loc.locator('option').evaluate_all('es=>es.map(e=>({v:e.value,disabled:e.disabled}))')
            val=next((o['v'] for o in opts if o['v'] and not o['disabled']),None)
            if val and css not in [item[0] for item in found]: found.append((css,val))
        except Exception: pass
    return found


def filter_one(page,cfg,combined=False):
    expose_filters(page)
    page.wait_for_function("() => document.querySelectorAll('#catalog-venue option').length > 1 && document.querySelectorAll('#catalog-genre option').length > 1", timeout=cfg['timeout_ms'])
    choices=find_filters(page,cfg)
    # Use a real listed movie so the positive filter cases have available data.
    movie = next((m for m in page.catalog_items if m.get('screenings') and m.get('genres')), None)
    if movie:
        choices = [('#catalog-venue', movie['screenings'][0]['venue']['slug']),
                   ('#catalog-genre', movie['genres'][0]['slug'])]
    if len(choices) < (2 if combined else 1):
        raise LookupError('No hay suficientes filtros nativos <select> configurados; si son controles personalizados requieren selectores y acciones propias')
    expected = {}
    total = 0
    notes = []
    for css, val in choices[:2 if combined else 1]:
        key = {'catalog-venue': 'sala', 'catalog-genre': 'genero'}[page.locator(css).get_attribute('id')]
        expected[key] = val
        ms, note = apply_catalog(page, cfg, lambda: page.locator(css).select_option(value=val), dict(expected))
        total += ms
        notes.append(note)
    return total, '; '.join(notes)


def detail(page,cfg):
    loc,css=available(page,cfg['selectores']['detalle'])
    if not loc: raise LookupError('Acceso a detalle no localizado')
    previous_url=page.url
    before=page.locator('body').inner_text()[:5000]
    t=time.perf_counter()
    loc.click(timeout=cfg['timeout_ms'])
    end=time.perf_counter()+cfg['timeout_interaccion_ms']/1000
    while time.perf_counter()<end:
        detail_loc,_=available(page,cfg['selectores']['detalle_contenido'])
        if detail_loc and detail_loc.locator('h1').count() and detail_loc.locator('h1').is_visible():
            return (time.perf_counter()-t)*1000,css
        page.wait_for_timeout(70)
    raise AssertionError('No se verifico apertura de ficha/modal/ruta de pelicula')


def run(cfg,reps,headless,out):
    rows=[]
    diagnostics={}
    with sync_playwright() as p:
        try:
            browser=p.chromium.launch(headless=headless, **({'channel': cfg['browser_channel']} if cfg.get('browser_channel') else {}))
        except Exception as exc:
            system_chromium=shutil.which('chromium') or shutil.which('google-chrome')
            if not system_chromium or 'Executable doesn\'t exist' not in str(exc):
                raise
            browser=p.chromium.launch(headless=headless,executable_path=system_chromium)
        for device,view in [('escritorio',{'width':1366,'height':768}),('movil',{'width':390,'height':844})]:
            context=browser.new_context(viewport=view,device_scale_factor=1)
            for iteration in range(1,reps+1):
                # Pace independent repetitions outside the measured action.
                time.sleep(cfg.get('pausa_iteracion_ms', 0) / 1000)
                page=context.new_page()
                page.config=cfg
                page.on('response', lambda response: diagnostics.setdefault('http_errors', []).append({'status':response.status,'url':response.url}) if response.status >= 400 else None)
                page.on('requestfailed', lambda request: diagnostics.setdefault('request_failures', []).append({'url':request.url,'failure':request.failure}))
                page.on('console', lambda message: diagnostics.setdefault('console_errors', []).append(message.text) if message.type == 'error' else None)
                page.set_default_timeout(cfg['timeout_ms'])
                print(f'{device} iteracion {iteration}/{reps}', flush=True)
                try:
                    ms,sel=load(page,cfg)
                    record(rows,'Carga de cartelera',device,iteration,3000,'OK',ms,f'Tarjetas visibles con: {sel}')
                    if iteration==1:
                        diagnostics[device]=diagnostic(page)
                        page.screenshot(path=str(out/f'{device}_cartelera.png'),full_page=True)
                except Exception as e:
                    record(rows,'Carga de cartelera',device,iteration,3000,'ERROR' if not isinstance(e,LookupError) else 'NO_EJECUTADO',note=str(e))
                    try:
                        diagnostics[device]=diagnostic(page)
                        page.screenshot(path=str(out/f'{device}_diagnostico.png'),full_page=True)
                    except Exception: pass
                    for scenario,lim in SCENARIOS[1:]:
                        record(rows,scenario,device,iteration,lim,'NO_EJECUTADO',note='Carga de cartelera no verificable')
                    page.close()
                    continue
                for scenario,limit,fn in [
                    ('Busqueda',2000,search),('Filtro individual',2000,lambda a,b:filter_one(a,b)),
                    ('Filtros combinados',2000,lambda a,b:filter_one(a,b,True)),
                    ('Detalle de pelicula',None,detail)]:
                    try:
                        phase = 'Preparacion'
                        fresh(page,cfg)
                        phase = 'Interaccion'
                        ms,sel=fn(page,cfg)
                        record(rows,scenario,device,iteration,limit,'OK',ms,f'Selector: {sel}')
                        if iteration==1:
                            page.screenshot(path=str(out/f'{device}_{scenario.lower().replace(" ", "_")}.png'),full_page=True)
                    except LookupError as e:
                        record(rows,scenario,device,iteration,limit,'NO_EJECUTADO',note=str(e))
                    except Exception as e:
                        record(rows,scenario,device,iteration,limit,'ERROR',note=f'{phase}: {e}; URL: {page.url}')
                        diagnostics.setdefault('scenario_errors', []).append({'scenario':scenario,'device':device,'iteration':iteration,'phase':phase,'error':str(e),'dom':diagnostic(page)})
                page.close()
            context.close()
        browser.close()
    return rows,diagnostics


def report(rows,diagnostics,out,cfg,reps):
    fields=['escenario','dispositivo','iteracion','estado','duracion_ms','limite_ms','cumple','detalle']
    with (out/'mediciones.csv').open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
    (out/'diagnostico_dom.json').write_text(json.dumps(diagnostics,ensure_ascii=False,indent=2),encoding='utf-8')
    summary=[]
    for scenario,limit in SCENARIOS:
        for dev in ('escritorio','movil'):
            subset=[r for r in rows if r['escenario']==scenario and r['dispositivo']==dev]
            valid=[float(r['duracion_ms']) for r in subset if r['estado']=='OK']
            errors=sum(r['estado']=='ERROR' for r in subset)
            skipped=sum(r['estado']=='NO_EJECUTADO' for r in subset)
            passed=sum(x <= limit for x in valid) if limit else None
            status=('NO_EVALUADO' if not valid or errors or skipped else
                    'CUMPLE' if limit and passed==len(valid) else
                    'NO_CUMPLE' if limit else 'MEDIDO_SIN_UMBRAL')
            summary.append({'escenario':scenario,'dispositivo':dev,'ok':len(valid),'errores':errors,
                            'no_ejecutado':skipped,'promedio_ms':round(statistics.mean(valid),2) if valid else None,
                            'mediana_ms':round(statistics.median(valid),2) if valid else None,
                            'p95_ms':round(percentile(valid,95),2) if valid else None,
                            'max_ms':max(valid) if valid else None,'limite_ms':limit,
                            'cumplimientos':f'{passed}/{len(valid)}' if limit and valid else '—', 'estado':status})
    now=datetime.now(timezone.utc).isoformat()
    (out/'resumen.json').write_text(json.dumps({'fecha_utc':now,'url':cfg['url'],'repeticiones':reps,'pausa_escenario_ms':cfg.get('pausa_escenario_ms',1200),'pausa_iteracion_ms':cfg.get('pausa_iteracion_ms',0),'resultados':summary},indent=2,ensure_ascii=False),encoding='utf-8')
    md=['# Pruebas de rendimiento – Salateca','','**URL:** '+cfg['url'],'**Fecha UTC:** '+now,
        '**Repeticiones por dispositivo:** '+str(reps),'',
        '| Escenario | Dispositivo | OK | Error | Omitidas | Promedio (ms) | P95 (ms) | Bajo umbral | Evaluación |',
        '|---|---|---:|---:|---:|---:|---:|---|---|']
    for s in summary:
        md.append('| '+ ' | '.join(str(v) if v is not None else '—' for v in
            [s['escenario'],s['dispositivo'],s['ok'],s['errores'],s['no_ejecutado'],s['promedio_ms'],s['p95_ms'],s['cumplimientos'],s['estado']])+' |')
    md+=['','## Metodología y limitaciones','- Prueba visual de navegador Chromium: mide desde la acción hasta el cambio observable del listado o la ficha, no tiempos internos de SQL o API.',
         '- La carga de cartelera incluye abrir la vista desde Inicio y verificar una tarjeta renderizada, no solo DOMContentLoaded. No representa LCP de Inicio.',
         '- Búsquedas y filtros verifican los parámetros de la petición, HTTP 200 y las tarjetas finales contra los identificadores de la API. Cero resultados requiere el mensaje vacío, sin carga ni error.',
         '- En móvil se abre el panel. Entre escenarios se limpian filtros sin recargar toda la aplicación. Filtros combinados suma ambas interacciones verificadas.',
         '- Los controles no localizados se registran NO_EJECUTADO y los fallos operativos ERROR. Solo todas las ejecuciones válidas bajo umbral acreditan cumplimiento.',
         '- Se conserva caché dentro de cada dispositivo, pero cada iteración usa una página nueva. Registrar la conexión, versión de código y número de registros para reproducibilidad.',
         '- Esta prueba no evalúa concurrencia, accesibilidad, seguridad, escritura/importación XLSX ni usabilidad con participantes.',
         '- Los percentiles con cinco ejecuciones son descriptivos, no estimaciones robustas de producción.',
         '- Revisar diagnostico_dom.json para adaptar selectores a los componentes reales del sitio.','']
    (out/'informe.md').write_text('\n'.join(md),encoding='utf-8')
    return summary


def main():
    a=argparse.ArgumentParser()
    a.add_argument('--config',type=Path,default=ROOT/'config_pruebas.json')
    a.add_argument('--repeticiones',type=int,default=5)
    a.add_argument('--salida',type=Path,default=Path('resultados_salateca'))
    a.add_argument('--visible',action='store_true')
    a.add_argument('--canal', choices=['chrome', 'msedge'], help='Usar un navegador instalado')
    args=a.parse_args()
    if not 1<=args.repeticiones<=30:a.error('Repeticiones entre 1 y 30')
    cfg=json.loads(args.config.read_text(encoding='utf-8'))
    if args.canal: cfg['browser_channel'] = args.canal
    url=urlparse(cfg['url'])
    if url.scheme not in ('https','http','file') or (url.scheme != 'file' and not url.hostname):a.error('URL no valida')
    args.salida.mkdir(parents=True,exist_ok=True)
    rows,diags=run(cfg,args.repeticiones,not args.visible,args.salida)
    summary=report(rows,diags,args.salida,cfg,args.repeticiones)
    for s in summary: print(f"{s['escenario']:22} {s['dispositivo']:11} {s['estado']:20} OK={s['ok']} ERROR={s['errores']} OMITIDAS={s['no_ejecutado']}")
    print('Archivos:',args.salida.resolve())


if __name__=='__main__':main()
