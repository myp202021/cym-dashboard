#!/usr/bin/env python3
"""
CyM — Panel de seguimiento mensual (se actualiza todos los lunes).

Entradas (scripts/seguimiento/raw/, NO se commitean):
  cym-meta-<AAAA-MM>.json  export de Meta bajado vía Chrome (adsmanager-graph): anuncios_<mes>, diario_<mes>, anuncios_<mes anterior>
                           (compatibilidad: cym-meta-oct.json con anuncios_oct / diario_oct / anuncios_sep)
  data/propiedades-catalogo.json  código → tipo y comuna (scripts/seguimiento/catalogo.py, correr antes)
  contactos-cym.xlsx       lista orgánica que manda CyM ("CONTACTOS CYM.xlsx"): una hoja por mes ("Septiembre", "Octubre"…)
                           con resumen COMUNA | CON CONTACTO | SIN CONTACTO | TOTAL y detalle con/sin contacto. Tiene prioridad.
  organico-<AAAA-MM>.txt   formato antiguo (texto pegado, como scripts/organico/entrada.txt), solo si no está la hoja del mes

Salida (sí se commitea, solo agregados, sin nombres ni teléfonos):
  data/seguimiento-<AAAA-MM>.json  y  data/seguimiento-index.json (meses disponibles)

Uso: python3 scripts/seguimiento/build.py 2026-10
"""
import json, os, re, sys, unicodedata, calendar
from collections import defaultdict, Counter
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'scripts', 'seguimiento', 'raw')
DATA = os.path.join(ROOT, 'data')
MES = sys.argv[1] if len(sys.argv) > 1 else date.today().strftime('%Y-%m')
# Si hay raw/fuente-organico-<MES>.txt, su texto reemplaza la leyenda de la fuente (cuando la hoja del mes une listas de CyM de varias fechas)
_FP = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw', f'fuente-organico-{MES}.txt')
FUENTE_EXTRA = open(_FP, encoding='utf-8').read().strip() if os.path.exists(_FP) else ''
MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
ABR = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']

def key(s): return unicodedata.normalize('NFKD', (s or '').lower()).encode('ascii', 'ignore').decode().replace('.', '').strip()
COMUNAS = {'las condes': 'Las Condes', 'la dehesa': 'La Dehesa', 'vitacura': 'Vitacura', 'sca': 'SCA',
           'san carlos de apoquindo': 'SCA', 'la reina': 'La Reina', 'departamentos': 'Departamentos', 'depto vitacura': 'Vitacura'}

PROPIEDADES = ('WhatsApp propiedades', 'Formulario propiedades')
SIN_COMUNA = 'Otras / sin comuna'

def comuna(txt):
    # "Las Condes / Modificado" → "Las Condes"; si no calza con una comuna conocida, no se inventa
    base = re.split(r'\s*/\s*|\s+-\s+', (txt or '').strip())[0]  # «La Dehesa - diciembre26» → La Dehesa
    return COMUNAS.get(key(base), SIN_COMUNA)

def clasifica(campana):
    c = campana or ''
    m = re.match(r'(?i)whatsapp\s*-\s*(.+)', c)
    if m: return comuna(m.group(1)), 'WhatsApp propiedades'
    # Desde 30 oct 2026 la venta vuelve a formulario: "Formulario - X" / "Formularios - X" (con datos del usuario)
    m = re.match(r'(?i)(?:clientes potenciales|formularios?)\s*-\s*(.+)', c)
    if m: return comuna(m.group(1)), 'Formulario propiedades'
    m = re.match(r'(?i)(?:nuevo director|anuncio director/?a?)\s+(.+)', c)
    if m: return comuna(m.group(1)), 'Captación nuevo director'
    return SIN_COMUNA, 'Marca / otros'

def codigo(anuncio):
    # el nombre del anuncio es el código de propiedad ("5693", "5693 - 2"); si no, "sin código"
    m = re.match(r'\s*(\d{4})\b', anuncio or '')
    return m.group(1) if m else 'sin código'

# 16 nov 2026 (Christopher: "no mezcles"): cada canal cuenta SOLO su resultado. WhatsApp = conversaciones; formulario de
# venta y búsqueda de directores = formularios. Meta reporta conversaciones sueltas en campañas de formulario y viceversa: no suman.
def tipo_de(a): return a.get('tipo') or clasifica(a.get('campana'))[1]
# 2 dic 2026 (Christopher): la cifra válida es la que muestra Meta. Cada campaña cuenta TODOS sus resultados (conversaciones
# de WhatsApp iniciadas + formularios), también los de otro canal; así el total del panel = lo que suma Meta (nov: 573).
def wa_de(a): return int(a.get('conv_wa', 0) or 0)
def form_de(a): return int(a.get('leads_form', 0) or 0)
def leads(a): return wa_de(a) + form_de(a)

def cargar_meta():
    y, m = map(int, MES.split('-'))
    # histórico mayo–septiembre bajado de una vez: {meses: {AAAA-MM: {anuncios, diario}}}
    hp = os.path.join(RAW, 'cym-meta-may-sep.json')
    if os.path.exists(hp):
        h = json.load(open(hp, encoding='utf-8'))
        if MES in h.get('meses', {}):
            prev = f'{y if m > 1 else y - 1}-{(m - 2) % 12 + 1:02d}'
            mm = h['meses'][MES]
            return dict(generado=h.get('generado')), mm['anuncios'], mm['diario'], h['meses'].get(prev, {}).get('anuncios', [])
    for nombre in (f'cym-meta-{MES}.json', f'cym-meta-{ABR[m-1]}.json'):
        p = os.path.join(RAW, nombre)
        if os.path.exists(p): break
    else: sys.exit(f'No encuentro el export de Meta para {MES} en {RAW}')
    d = json.load(open(p, encoding='utf-8'))
    prev = ABR[(m - 2) % 12]
    ads = d.get(f'anuncios_{ABR[m-1]}') or d.get('anuncios_mes') or []
    diario = d.get(f'diario_{ABR[m-1]}') or d.get('diario_mes') or []
    ads_prev = d.get(f'anuncios_{prev}') or d.get('anuncios_mes_anterior') or []
    return d, ads, diario, ads_prev

def tot(rows):
    g = sum(r['gasto'] for r in rows); l = sum(leads(r) for r in rows)
    return dict(gasto=round(g), leads=l, conv_wa=sum(wa_de(r) for r in rows),
                leads_form=sum(form_de(r) for r in rows),
                impresiones=sum(r.get('impresiones', 0) for r in rows), clics=sum(r.get('clics', 0) for r in rows),
                cpl=round(g / l) if l and g else None)

def agrupa(rows, fkey, extra=None):
    grp = defaultdict(list)
    for r in rows: grp[fkey(r)].append(r)
    out = []
    for k, rs in grp.items():
        t = tot(rs); t.update(extra(k, rs) if extra else {}); out.append(t)
    return sorted(out, key=lambda x: -x['gasto'])


# Catálogo código → tipo y comuna (data/propiedades-catalogo.json, armado por catalogo.py desde la ficha pública de CyM)
CAT_P = os.path.join(DATA, 'propiedades-catalogo.json')
CAT = json.load(open(CAT_P, encoding='utf-8'))['codigos'] if os.path.exists(CAT_P) else {}
ZONA = {'lo barnechea': 'La Dehesa', 'la dehesa': 'La Dehesa', 'sca': 'San Carlos de Apoquindo',
        'san carlos de apoquindo': 'San Carlos de Apoquindo', 'las condes': 'Las Condes', 'vitacura': 'Vitacura',
        'la reina': 'La Reina'}
def zona(txt): return ZONA.get(key(txt), txt) if txt and txt != 'Sin dato' else ''

def resolver(cod, com_lista):
    """Tipo y comuna de un contacto. La comuna de la lista de CyM manda; si es 'Departamentos (sin comuna)', 'Sin comuna'
    o ambigua ('La Reina / Las Condes'), se usa la de la ficha de la propiedad. Nada se inventa: lo no resuelto = 'Sin dato'."""
    c = CAT.get(cod or '', {})
    k = key(com_lista)
    depto = k.startswith('departamento')
    if depto: return 'Depto', 'Departamentos'
    tipo = 'Depto' if depto else (c.get('tipo') if c.get('tipo') not in (None, '', 'Sin dato') else 'Sin dato')
    resto = re.sub(r'^departamentos?\s*[-–(]*\s*', '', com_lista or '', flags=re.I).strip(' )')
    opciones = [x.strip() for x in re.split(r'\s*/\s*', resto)] if resto and key(resto) not in ('sin comuna', '') else []
    cat_z = zona(c.get('comuna'))
    if len(opciones) == 1: comuna_r = zona(opciones[0])
    elif len(opciones) > 1: comuna_r = cat_z if cat_z in [zona(o) for o in opciones] else ' / '.join(zona(o) for o in opciones)
    else: comuna_r = cat_z or 'Sin dato'
    return tipo, comuna_r

# 26 oct: la lista de CyM trae la misma comuna escrita de varias formas ("La Dehsa", "La Dehesa ", "--", "Depto Las Condes").
# Se unifica al leer; los departamentos van todos a "Departamentos", sin importar la comuna (pedido de Christopher).
LISTA_COM = {'la dehesa': 'La Dehesa', 'la dehsa': 'La Dehesa', 'lo barnechea': 'La Dehesa', 'las condes': 'Las Condes',
             'vitacura': 'Vitacura', 'la reina': 'La Reina', 'sca': 'San Carlos de Apoquindo',
             'san carlos de apoquindo': 'San Carlos de Apoquindo', 'los dominicos': 'Los Dominicos', 'las condez': 'Las Condes'}
def norm_lista(t):
    k = ' '.join(key(t).split())
    if k.strip('- ') in ('', 'sin comuna', 'sin dato') or 'arriendo' in k: return 'Sin comuna'  # «busca arriendo» no es comuna
    if re.match(r'^(depto|deptos|departamento)', k): return 'Departamentos'
    return LISTA_COM.get(k, ' / '.join(LISTA_COM.get(x.strip(), x.strip().title()) for x in k.split('/')) if '/' in k else (t or '').strip())

def _int(v):
    try: return int(str(v).strip())
    except Exception: return 0

def organico_xlsx():
    """Lee la hoja del mes en contactos-cym.xlsx. El resumen de la hoja manda; el detalle aporta códigos y se cuadra."""
    import openpyxl
    y, m = map(int, MES.split('-'))
    # prioridad: archivo propio del mes ("CONTACTOS CYM-OCTUBRE.xlsx"); si no, la hoja del mes en contactos-cym.xlsx
    cands = [f for f in os.listdir(RAW) if f.lower().endswith('.xlsx') and key(f.replace('-', ' ')).find(MESES[m-1]) >= 0]
    cands += ['contactos-cym.xlsx']
    ws = None
    for f in cands:
        pth = os.path.join(RAW, f)
        if not os.path.exists(pth): continue
        wb = openpyxl.load_workbook(pth, data_only=True)
        ws = next((w for w in wb.worksheets if key(w.title) == MESES[m-1]), None)
        if ws is not None: archivo = f; break
    if ws is None: return None
    rows = [[c for c in r] for r in ws.iter_rows()]
    def val(c):
        if c is None or c.value is None: return ''
        v = c.value
        if isinstance(v, float) and v.is_integer(): v = int(v)  # códigos/celulares que Excel guardó como 5615.0
        return re.sub(r'^(\d+)\.0$', r'\1', str(v).strip())
    # 1) resumen
    resumen, i = {}, 0
    while i < len(rows) and key(val(rows[i][0])) != 'comuna': i += 1
    i += 1
    tot_hoja = None
    while i < len(rows) and val(rows[i][0]):
        nom = norm_lista(val(rows[i][0])); con, sin, t = (_int(val(rows[i][j])) for j in (1, 2, 3))
        if key(nom) == 'total': tot_hoja = dict(con=con, sin=sin, total=t); break
        p_ = resumen.get(nom, dict(con=0, sin=0, total=0))
        resumen[nom] = dict(con=p_['con'] + con, sin=p_['sin'] + sin, total=p_['total'] + t); i += 1
    # 2) detalle: izquierda = con contacto (NOMBRE, CELULAR, CÓDIGO, COMUNA[, FECHA]); derecha = sin contacto (NOMBRE, CÓDIGO, COMUNA[, FECHA]).
    # Las columnas se ubican por el encabezado (20 oct: se pidió a Nicole agregar FECHA = día en que entró el contacto).
    while i < len(rows) and key(val(rows[i][0])) != 'nombre': i += 1
    hdr = [key(val(c)) if c is not None else '' for c in rows[i]] if i < len(rows) else []
    noms = [j for j, h in enumerate(hdr) if h == 'nombre']
    izq, der = (noms + [None, None])[:2]
    def col(desde, hasta, nombre):
        for j in range(desde, hasta if hasta is not None else len(hdr)):
            if hdr[j].startswith(nombre): return j
        return None
    L = dict(n=izq, cel=col(izq, der, 'celular'), cod=col(izq, der, 'codigo'), com=col(izq, der, 'comuna'), fec=col(izq, der, 'fecha'))
    R = dict(n=der, cod=col(der or 0, None, 'codigo'), com=col(der or 0, None, 'comuna'), fec=col(der or 0, None, 'fecha'), rec=col(der or 0, None, 're contact')) if der is not None else None
    def fecha(c):
        if c is None or c.value is None: return ''
        v = c.value
        if hasattr(v, 'strftime'): return v.strftime('%Y-%m-%d')
        m_ = re.match(r'^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$', str(v).strip())
        if m_: d_, mo, a = m_.groups(); return f"{('20' + a) if len(a) == 2 else a}-{int(mo):02d}-{int(d_):02d}"
        return str(v).strip()
    def cel_ok(c):  # celular chileno: 9 dígitos con 9 inicial, o 56 + 9 dígitos
        d = re.sub(r'\D', '', c or '')
        return bool(re.fullmatch(r'9\d{8}|569\d{8}', d))
    com2s_raw = lambda r, R: val(r[R['com']]) if R.get('com') is not None and R['com'] < len(r) else ''
    det = defaultdict(lambda: dict(con=0, sin=0, codigos=Counter())); revisar = 0
    privado = []  # detalle con datos personales: SOLO a raw/ (gitignored); se publica cifrado con cifrar-detalle.mjs
    grupo = re.compile(r'.*\(\d+\)\s*$')
    g = lambda r, j: val(r[j]) if j is not None and j < len(r) else ''
    for r in rows[i + 1:]:
        r = r + [None] * 12
        n, cel, cod, com = g(r, L['n']), g(r, L['cel']), g(r, L['cod']), g(r, L['com'])
        com = norm_lista(com) if (n and com) else com
        if not cod.strip('- '): cod = ''
        if n and not grupo.match(n):
            d = det[com or 'Sin comuna']; d['con'] += 1
            if cod and cod != '-': d['codigos'][cod] += 1
            cc = r[L['cel']] if L['cel'] is not None else None
            f = cc.fill if cc is not None else None
            color = (f.fgColor.rgb if f is not None and f.fill_type and f.fgColor is not None and isinstance(f.fgColor.rgb, str) else '') or ''
            amarillo = color[-6:].upper() in ('FFFF00', 'FFF2CC', 'FFF2B3', 'FFEB9C', 'FFFF99', 'FFE699', 'FFD966')
            amarillo = amarillo or not cel_ok(cel)  # amarillo en la hoja o formato incompleto/extranjero
            revisar += amarillo
            privado.append(dict(estado='Con contacto', nombre=n, celular=cel, codigo=cod if cod != '-' else '', comuna=com or 'Sin comuna', revisar=bool(amarillo), fecha=fecha(r[L['fec']]) if L['fec'] is not None else ''))
        if R is None: continue
        n2, cod2, com2 = g(r, R['n']), g(r, R['cod']), g(r, R['com'])
        com2 = norm_lista(com2) if (n2 and com2) else com2
        if not cod2.strip('- '): cod2 = ''
        if n2 and not grupo.match(n2):
            d = det[com2 or 'Sin comuna']; d['sin'] += 1
            if cod2 and cod2 != '-': d['codigos'][cod2] += 1
            rec_raw = g(r, R['rec']) if R.get('rec') is not None else ''
            arr = 'arriendo' in key(rec_raw) or 'arriendo' in key(com2s_raw(r, R))
            rk = key(rec_raw)
            rec = 'SÍ' if rk.startswith('si') else 'NO' if rk.startswith('no') else ''
            privado.append(dict(estado='Sin contacto', nombre=n2, celular='', codigo=cod2 if cod2 != '-' else '', comuna=com2 or 'Sin comuna', revisar=False, fecha=fecha(r[R['fec']]) if R['fec'] is not None else '',
                                recontactada=rec, nota_recontacto=rec_raw if rec_raw.upper() not in ('SÍ', 'SI', 'NO') else '', busca_arriendo=bool(arr)))
    res, dif = [], []
    for nom, s_ in resumen.items():
        d = det.get(nom, dict(con=0, sin=0, codigos=Counter()))
        if (d['con'], d['sin']) != (s_['con'], s_['sin']): dif.append(f"{nom}: hoja {s_['con']}/{s_['sin']} vs detalle {d['con']}/{d['sin']}")
        res.append(dict(comuna=nom, total=s_['total'], con_contacto=s_['con'], sin_contacto=s_['sin'],
                        pct_contacto=round(100 * s_['con'] / s_['total']) if s_['total'] else 0,
                        top_codigos=[dict(codigo=c, n=k) for c, k in d['codigos'].most_common(3)]))
    for nom in det:
        if nom not in resumen: dif.append(f"{nom}: está en el detalle y no en el resumen")
    res.sort(key=lambda x: (x['comuna'] == 'Sin comuna', -x['total']))
    con = sum(r['con_contacto'] for r in res); total = sum(r['total'] for r in res)
    if tot_hoja and (tot_hoja['con'], tot_hoja['total']) != (con, total): dif.append(f"TOTAL hoja {tot_hoja} vs suma comunas {con}/{total}")
    top = Counter()
    for d in det.values(): top.update(d['codigos'])
    if dif: print('  ⚠ orgánico, diferencias resumen vs detalle:', '; '.join(dif))
    # 28-12-2026: «con contacto» exige un número; un guion o vacío cuenta como sin teléfono
    for f in privado:
        if f['estado'] == 'Con contacto' and len(re.sub(r'\D', '', f['celular'] or '')) < 8: f['estado'] = 'Sin contacto'; f['recontactada'] = ''; f['busca_arriendo'] = False
    for f in privado:
        f['lista_comuna'] = f['comuna']; f['tipo'], f['comuna'] = resolver(f['codigo'], f['comuna'])
        # «busca arriendo» no es lead de venta: va como «Otros (arriendo)», no como casa ni depto (el panel lo cuenta en «otros»)
        if f.get('busca_arriendo'): f['tipo'] = 'Otros (arriendo)'
    json.dump(dict(mes=MES, hoja=ws.title, filas=privado), open(os.path.join(RAW, f'organico-detalle-{MES}.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    # agregados por comuna REAL (resuelta con el catálogo) y por tipo; los totales cuadran con el resumen de la hoja
    g = defaultdict(lambda: dict(con=0, sin=0, casas=0, deptos=0, otros=0, codigos=Counter()))
    for f in privado:
        x = g[f['comuna']]; x['con' if f['estado'] == 'Con contacto' else 'sin'] += 1
        x['casas' if f['tipo'] == 'Casa' else 'deptos' if f['tipo'] == 'Depto' else 'otros'] += 1
        if f['codigo']: x['codigos'][f['codigo']] += 1
    if sum(v['con'] + v['sin'] for v in g.values()) == total:
        res = [dict(comuna=k, total=v['con'] + v['sin'], con_contacto=v['con'], sin_contacto=v['sin'],
                    pct_contacto=round(100 * v['con'] / (v['con'] + v['sin'])), casas=v['casas'], deptos=v['deptos'], otros=v['otros'],
                    top_codigos=[dict(codigo=c, n=n) for c, n in v['codigos'].most_common(3)]) for k, v in g.items()]
        res.sort(key=lambda x: (x['comuna'] == 'Sin dato', -x['total']))
    con = sum(f['estado'] == 'Con contacto' for f in privado) if len(privado) == total else con
    pt = defaultdict(lambda: dict(con=0, sin=0))
    for f in privado: pt[f['tipo']]['con' if f['estado'] == 'Con contacto' else 'sin'] += 1
    por_tipo = sorted([dict(tipo=k, total=v['con'] + v['sin'], con_contacto=v['con'], sin_contacto=v['sin'],
                            pct_contacto=round(100 * v['con'] / (v['con'] + v['sin']))) for k, v in pt.items()], key=lambda x: (x['tipo'] == 'Sin dato', -x['total']))
    sin_res = sorted({f['codigo'] for f in privado if f['codigo'] and (f['tipo'] == 'Sin dato' or f['comuna'] == 'Sin dato')})
    if sin_res: print('  códigos sin tipo/comuna en el catálogo:', ', '.join(sin_res))
    sins = [f for f in privado if f['estado'] == 'Sin contacto']
    recont = dict(si=sum(f['recontactada'] == 'SÍ' for f in sins), no=sum(f['recontactada'] == 'NO' for f in sins),
                  sin_dato=sum(f['recontactada'] == '' for f in sins), no_por_arriendo=sum(f['recontactada'] == 'NO' and f['busca_arriendo'] for f in sins)) if any(f['recontactada'] for f in sins) else None
    arriendo = sum(1 for f in privado if f.get('busca_arriendo'))
    return dict(estado='cargado', fuente=FUENTE_EXTRA or f'{archivo} (CyM), hoja {ws.title}', por_comuna=res, por_tipo=por_tipo, total=total,
                con_contacto=con, sin_contacto=total - con, pct_contacto=round(100 * con / total) if total else 0,
                top_codigos=[dict(codigo=c, n=k) for c, k in top.most_common(8)], celulares_revisar=revisar,
                diferencias=dif, **(dict(recontactados=recont) if recont else {}), **(dict(busca_arriendo=arriendo) if arriendo else {}))

def org_previo():
    # En la nube (GitHub) no está la lista orgánica de CyM (tiene nombres y teléfonos): se conserva lo ya publicado del mes
    p = os.path.join(DATA, f'seguimiento-{MES}.json')
    if not os.path.exists(p): return None
    o = json.load(open(p, encoding='utf-8')).get('organico')
    return o if o and o.get('estado') != 'pendiente' else None

def organico():
    x = organico_xlsx()
    if x: return x
    p = os.path.join(RAW, f'organico-{MES}.txt')
    if not os.path.exists(p): return None
    def norm(s): return ' '.join((s or '').replace('\xa0', ' ').split()).strip()
    filas = []
    for line in open(p, encoding='utf-8'):
        c = line.rstrip('\n').split('\t') + [''] * 9
        L = [norm(x) for x in c[:5]]; R = [norm(x) for x in c[5:8]]
        if L[0] or L[2]: filas.append(('con', L[2], L[3]))
        if R[0]: filas.append(('sin', R[1], R[2]))
    out = []
    for est, cod, com in filas:
        codes = [x.strip() for x in re.split(r'[|/]', cod) if x.strip() and x.strip() != '-'] or ['']
        coms = [x.strip() for x in com.split('|')]
        for i, cd in enumerate(codes):
            cm = coms[i] if i < len(coms) else coms[0]
            out.append([est, cd, COMUNAS.get(key(cm), '') if cm and cm != '-' else ''])
    c2 = Counter((cd, cm) for _, cd, cm in out if cd and cm); best = {}
    for (cd, cm), n in c2.items():
        if cd not in best or n > c2[(cd, best[cd])]: best[cd] = cm
    for r in out:
        if not r[2] and r[1] in best: r[2] = best[r[1]]
    grp = defaultdict(list)
    for est, cd, cm in out: grp[cm or 'Sin comuna'].append((est, cd))
    res = []
    for cm, rs in grp.items():
        con = sum(1 for e, _ in rs if e == 'con'); total = len(rs)
        top = Counter(cd for _, cd in rs if cd).most_common(3)
        res.append(dict(comuna=cm, total=total, con_contacto=con, sin_contacto=total - con,
                        pct_contacto=round(100 * con / total) if total else 0, top_codigos=[dict(codigo=c, n=n) for c, n in top]))
    res.sort(key=lambda x: (x['comuna'] == 'Sin comuna', -x['total']))
    con = sum(r['con_contacto'] for r in res); total = sum(r['total'] for r in res)
    return dict(estado='cargado', por_comuna=res, total=total, con_contacto=con, sin_contacto=total - con,
                pct_contacto=round(100 * con / total) if total else 0)

def main():
    d, ads, diario, ads_prev = cargar_meta()
    y, m = map(int, MES.split('-'))
    hasta = d.get('periodo', {}).get('hasta') or max(r['fecha'] for r in diario)
    dias = int(hasta[8:10]) if hasta[:7] == MES else calendar.monthrange(y, m)[1]
    # si el export se bajó el mismo día de "hasta", ese día va parcial: no cuenta para comparar el ritmo
    if (d.get('generado') or '')[:10] == hasta and dias > 1: dias -= 1
    completo = dias == calendar.monthrange(y, m)[1]
    for r in ads + ads_prev:
        r['comuna'], r['tipo'] = clasifica(r['campana'])
        r['codigo'] = codigo(r['anuncio'])
    # REGLA (Christopher/Camila, 13 oct 2026): leads de VENTA = solo campañas de propiedades. Venta por FORMULARIO
    # ("Clientes potenciales - X") del 15 may al 3 ago; venta por WHATSAPP desde ago (prueba 29 jul). Desde el 5 ago los
    # formularios son solo búsqueda de personas ("Nuevo director …", captación de directores): NO es venta, va aparte.
    venta = [r for r in ads if r['tipo'] in PROPIEDADES]
    venta_prev = [r for r in ads_prev if r['tipo'] in PROPIEDADES]
    dirs = [r for r in ads if r['tipo'] == 'Captación nuevo director']
    kpi = tot(venta)
    kpi['gasto_total'] = round(sum(r['gasto'] for r in ads))
    td = tot(dirs)
    kpi['directores'] = dict(gasto=td['gasto'], leads=td['leads'], cpl=td['cpl'])
    kpi['gasto_otros'] = round(sum(r['gasto'] for r in ads if r['tipo'] == 'Marca / otros'))
    # 2 dic 2026 (Christopher): leads de la cuenta = lo que muestra Meta, desagregado por tipo de campaña según su nombre:
    # comunas (venta de casas: «WhatsApp - X», «Formulario - X»), directores (reclutamiento: «Nuevo director X») y pilotos (el resto).
    pil = [r for r in ads if r['tipo'] == 'Marca / otros']
    kpi['cuenta'] = dict(venta=kpi['leads'], directores=td['leads'], pilotos=sum(leads(r) for r in pil),
                         total=kpi['leads'] + td['leads'] + sum(leads(r) for r in pil),
                         meta_suma=sum(int(r.get('conv_wa', 0) or 0) + int(r.get('leads_form', 0) or 0) for r in ads),
                         campanas_piloto=sorted({r['campana'] for r in pil if leads(r) or r['gasto']}))
    dias_prev = calendar.monthrange(y if m > 1 else y - 1, m - 1 if m > 1 else 12)[1]
    tp = tot(venta_prev)
    f = 1 if completo else dias / dias_prev  # mes cerrado: contra el mes anterior completo; mes en curso: mismo ritmo de días
    ritmo_prev = dict(gasto=round(tp['gasto'] * f), leads=round(tp['leads'] * f), cpl=tp['cpl'],
                      gasto_mes=tp['gasto'], leads_mes=tp['leads'], dias_mes=dias_prev) if ads_prev else None
    # 9 dic 2026: mes en curso → el mes anterior se compara con lo REAL de los mismos días (diario de Meta), nunca prorrateado.
    real_prev = None; mismos = None
    if not completo:
        yp, mp_ = (y, m - 1) if m > 1 else (y - 1, 12)
        pp = os.path.join(RAW, f'cym-meta-{yp}-{mp_:02d}.json')
        dp = (json.load(open(pp, encoding='utf-8')).get(f'diario_{ABR[mp_ - 1]}') or []) if os.path.exists(pp) else []
        if dp:
            real_prev = []
            for r in dp:
                if int(r['fecha'][8:10]) <= dias:
                    c_, t_ = clasifica(r['campana']); real_prev.append(dict(r, comuna=c_, tipo=t_))
            todo_prev = real_prev
            real_prev = [r for r in real_prev if r['tipo'] in PROPIEDADES]
            tr = tot(real_prev)
            dprev = [r for r in todo_prev if r['tipo'] == 'Captación nuevo director']; tdp = tot(dprev)
            kp = dict(tr); kp['directores'] = dict(gasto=tdp['gasto'], leads=tdp['leads'], cpl=tdp['cpl'])
            kp['gasto_otros'] = round(sum(r['gasto'] for r in todo_prev if r['tipo'] == 'Marca / otros'))
            mismos = dict(dias=dias, kpi=kp,
                          por_comuna=agrupa(real_prev, lambda r: r['comuna'], lambda k, rs: dict(comuna=k)),
                          directores_por_comuna=agrupa(dprev, lambda r: r['comuna'], lambda k, rs: dict(comuna=k)))
            ritmo_prev = dict(gasto=tr['gasto'], leads=tr['leads'], cpl=tr['cpl'], gasto_mes=tp['gasto'], leads_mes=tp['leads'],
                              dias_mes=dias_prev, mismos_dias=dias)
    por_campana = agrupa(ads, lambda r: r['campana'], lambda k, rs: dict(campana=k, comuna=rs[0]['comuna'], tipo=rs[0]['tipo'], anuncios=len(rs)))
    prev_camp = {c['campana']: c for c in agrupa(ads_prev, lambda r: r['campana'], lambda k, rs: dict(campana=k))}
    for c in por_campana:
        p = prev_camp.get(c['campana']); c['cpl_mes_anterior'] = p['cpl'] if p else None
        if real_prev is not None:  # 9-12: mes en curso → CPL de la campaña en los mismos días del mes anterior
            q = [r for r in todo_prev if r['campana'] == c['campana']]
            c['cpl_mes_anterior'] = tot(q)['cpl'] if q else None
    por_comuna = agrupa(venta, lambda r: r['comuna'], lambda k, rs: dict(comuna=k, anuncios=len(rs),
                        gasto_whatsapp=round(sum(x['gasto'] for x in rs if x['tipo'] == 'WhatsApp propiedades')),
                        gasto_director=round(sum(x['gasto'] for x in rs if x['tipo'] == 'Captación nuevo director')),
                        gasto_otros=round(sum(x['gasto'] for x in rs if x['tipo'] == 'Marca / otros'))))
    prev_com = {c['comuna']: c for c in agrupa(venta_prev, lambda r: r['comuna'], lambda k, rs: dict(comuna=k))}
    directores_por_comuna = agrupa(dirs, lambda r: r['comuna'], lambda k, rs: dict(comuna=k))
    for c in por_comuna:
        p = prev_com.get(c['comuna']); c['cpl_mes_anterior'] = p['cpl'] if p else None
        # 12 nov 2026: vista por comuna en el panel → leads y gasto del mes anterior al mismo ritmo de días, por comuna
        c['leads_mes_anterior'] = round(p['leads'] * f) if p else None
        c['gasto_mes_anterior'] = round(p['gasto'] * f) if p else None
        if real_prev is not None:
            q = tot([r for r in real_prev if r['comuna'] == c['comuna']])
            c['leads_mes_anterior'], c['gasto_mes_anterior'], c['cpl_mes_anterior'] = q['leads'], q['gasto'], q['cpl']
    props = [r for r in ads if r['tipo'] in PROPIEDADES]
    por_codigo = agrupa(props, lambda r: (r['codigo'], r['comuna']), lambda k, rs: dict(codigo=k[0], comuna=k[1]))
    # 9-12-2026 (Christopher: «por propiedad, comparativa misma fecha mes anterior»): cada código contra el mes anterior.
    # Mes cerrado: mes anterior completo (ads_prev). Mes en curso: anuncios del mes anterior de los días 1..N
    # (clave raw «anuncios_<abr>_mismos_dias», la baja actualizador-meta-cym); si no está, queda sin comparación.
    cod_prev, cod_fuente = None, None
    if completo:
        cod_prev, cod_fuente = [r for r in ads_prev if r['tipo'] in PROPIEDADES], 'mes anterior completo'
    else:
        yp2, mp2 = (y, m - 1) if m > 1 else (y - 1, 12)
        pp2 = os.path.join(RAW, f'cym-meta-{y}-{m:02d}.json')
        bruto = json.load(open(pp2, encoding='utf-8')).get(f'anuncios_{ABR[mp2 - 1]}_mismos_dias') if os.path.exists(pp2) else None
        if bruto and bruto.get('dias') == dias:
            cod_prev = []
            for r in bruto['anuncios']:
                c_, t_ = clasifica(r['campana'])
                if t_ in PROPIEDADES: cod_prev.append(dict(r, comuna=c_, tipo=t_, codigo=codigo(r['anuncio'])))
            cod_fuente = f'mismos días (1–{dias})'
            # Cuadre con Meta: por anuncio tiene que sumar lo mismo que el diario de Meta esos días; si no, no se publica.
            if real_prev is None or abs(tot(cod_prev)['gasto'] - tot(real_prev)['gasto']) > 1 or tot(cod_prev)['leads'] != tot(real_prev)['leads']:
                print(f"  ⚠ anuncios por código {cod_fuente} NO cuadran con el diario de Meta: sin comparación por código")
                cod_prev, cod_fuente = None, None
    if cod_prev is not None:
        pc_ = {(x['codigo'], x['comuna']): x for x in agrupa(cod_prev, lambda r: (r['codigo'], r['comuna']), lambda k, rs: dict(codigo=k[0], comuna=k[1]))}
        for c in por_codigo:
            q = pc_.get((c['codigo'], c['comuna']))
            c['gasto_mes_anterior'] = q['gasto'] if q else 0; c['leads_mes_anterior'] = q['leads'] if q else 0
            c['cpl_mes_anterior'] = q['cpl'] if q else None
    serie = defaultdict(lambda: dict(gasto=0, leads=0))
    for r in diario:
        if clasifica(r['campana'])[1] not in PROPIEDADES: continue  # serie = solo campañas de venta
        serie[r['fecha']]['gasto'] += r['gasto']; serie[r['fecha']]['leads'] += leads(r)
    # 3 dic 2026: un día sin gasto ni leads (ej. 26-11) no viene en el diario de Meta → igual va en la serie con 0,
    # para que el eje del gráfico no se salte el día. Desde el primer día con datos hasta «hasta».
    if serie:
        _d0, _d1 = date.fromisoformat(min(serie)), date.fromisoformat(max(max(serie), hasta))
        for _i in range((_d1 - _d0).days + 1): serie[(_d0 + timedelta(days=_i)).isoformat()]
    serie = [dict(fecha=f, gasto=round(v['gasto']), leads=v['leads']) for f, v in sorted(serie.items())]
    # 12 nov 2026 (Christopher: "se tiene que poder ver por comuna"): serie diaria de venta por comuna
    sc_ = defaultdict(lambda: defaultdict(lambda: dict(gasto=0, leads=0)))
    for r in diario:
        com, tip = clasifica(r['campana'])
        if tip not in PROPIEDADES: continue
        sc_[com][r['fecha']]['gasto'] += r['gasto']; sc_[com][r['fecha']]['leads'] += leads(r)
    fechas = [x['fecha'] for x in serie]
    serie_por_comuna = {com: [dict(fecha=fe, gasto=round(v[fe]['gasto']) if fe in v else 0, leads=v[fe]['leads'] if fe in v else 0) for fe in fechas]
                        for com, v in sc_.items()}
    # 16 nov 2026: bloques separados por canal (Formulario / WhatsApp), cada uno con KPIs, campañas y serie, por comuna
    CAN = {'Formulario': 'Formulario propiedades', 'WhatsApp': 'WhatsApp propiedades'}
    canales = {}
    for cn, tp_ in CAN.items():
        rows = [r for r in venta if r['tipo'] == tp_]; rows_p = [r for r in venta_prev if r['tipo'] == tp_]
        if not rows and not rows_p: continue
        def bloque(rs, rp):
            t = tot(rs); q = tot(rp)
            t['mes_anterior'] = dict(gasto=round(q['gasto'] * f), leads=round(q['leads'] * f), cpl=q['cpl']) if rp else None
            if real_prev is not None and rp:
                q2 = tot([r for r in real_prev if r['tipo'] == rp[0]['tipo'] and r['comuna'] in {x['comuna'] for x in rp}])
                t['mes_anterior'] = dict(gasto=q2['gasto'], leads=q2['leads'], cpl=q2['cpl'])
            return t
        coms_ = sorted({r['comuna'] for r in rows})
        sd = defaultdict(lambda: defaultdict(lambda: dict(gasto=0, leads=0)))
        for r in diario:
            com, tip = clasifica(r['campana'])
            if tip != tp_: continue
            for k_ in ('Todas', com):
                sd[k_][r['fecha']]['gasto'] += r['gasto']; sd[k_][r['fecha']]['leads'] += leads(r)
        canales[cn] = dict(
            total=bloque(rows, rows_p),
            por_comuna={c: bloque([r for r in rows if r['comuna'] == c], [r for r in rows_p if r['comuna'] == c]) for c in coms_},
            serie={k_: [dict(fecha=fe, gasto=round(v[fe]['gasto']) if fe in v else 0, leads=v[fe]['leads'] if fe in v else 0) for fe in fechas] for k_, v in sd.items()})
    for c in por_codigo:
        c['canal'] = 'Formulario' if any(r['tipo'] == 'Formulario propiedades' for r in props if r['codigo'] == c['codigo'] and r['comuna'] == c['comuna']) else 'WhatsApp'
    por_codigo_canal = agrupa(props, lambda r: (r['codigo'], r['comuna'], r['tipo']), lambda k, rs: dict(codigo=k[0], comuna=k[1], canal='Formulario' if k[2] == 'Formulario propiedades' else 'WhatsApp'))
    # 16-12-2026 pestaña «Captación ejecutivos»: búsqueda de directores por día y campaña (no es venta)
    directores_diario = sorted([dict(fecha=r['fecha'], campana=r['campana'], comuna=clasifica(r['campana'])[0], gasto=round(r['gasto']),
                                     impresiones=r.get('impresiones', 0), clics=r.get('clics', 0), leads=leads(r))
                                for r in diario if clasifica(r['campana'])[1] == 'Captación nuevo director'], key=lambda x: (x['fecha'], x['campana']))
    sin_leads = [c for c in por_codigo if c['leads'] == 0 and c['gasto'] > 0 and c['codigo'] != 'sin código']
    out = dict(mes=MES, titulo=f'{MESES[m-1].capitalize()} {y}', desde=f'{MES}-01', hasta=hasta, dias=dias,
               generado=d.get('generado'), fuente='Meta Ads (cuenta act_2505215759834007), atribución por defecto',
               completo=completo, kpi=kpi,
               mes_anterior=dict(nombre=MESES[(m - 2) % 12], **ritmo_prev) if ritmo_prev else None,
               mes_anterior_mismos_dias=mismos, por_codigo_comparacion=cod_fuente,
               alertas=dict(codigos_sin_leads=len(sin_leads), gasto_sin_leads=round(sum(c['gasto'] for c in sin_leads)),
                            gasto_whatsapp=round(sum(r['gasto'] for r in props))),
               por_campana=por_campana, por_comuna=por_comuna, directores_por_comuna=directores_por_comuna, por_codigo=por_codigo, por_codigo_canal=por_codigo_canal, canales=canales, serie_diaria=serie, serie_por_comuna=serie_por_comuna, directores_diario=directores_diario,
               organico=organico() or org_previo() or dict(estado='pendiente', nota=f'Pendiente lista orgánica de {MESES[m-1]} (la manda CyM los lunes).'))
    os.makedirs(DATA, exist_ok=True)
    # 21-12-2026: orgánico «mismos días del mes anterior» calculado del detalle (raw, solo en el Mac): 1 al último día con
    # contactos en la lista del mes, contra los contactos con fecha 1 a ese día del mes anterior. Si no hay detalle (nube), se conserva.
    try:
        o_ = out.get('organico')
        y_, m_ = map(int, MES.split('-')); pm_ = f'{y_ if m_ > 1 else y_ - 1}-{(m_ - 2) % 12 + 1:02d}'
        dp_, dc_ = os.path.join(RAW, f'organico-detalle-{pm_}.json'), os.path.join(RAW, f'organico-detalle-{MES}.json')
        if isinstance(o_, dict) and o_.get('estado') == 'cargado' and not out.get('completo') and os.path.exists(dp_) and os.path.exists(dc_):
            fc_ = [f['fecha'] for f in json.load(open(dc_, encoding='utf-8'))['filas'] if (f.get('fecha') or '').startswith(MES)]
            if fc_:
                N_ = int(max(fc_)[8:10]); fp_ = json.load(open(dp_, encoding='utf-8'))['filas']
                s_ = [f for f in fp_ if (f.get('fecha') or '')[:7] == pm_ and int(f['fecha'][8:10]) <= N_]
                if len(s_) and all(f.get('fecha') for f in fp_):
                    o_['mes_anterior_mismos_dias'] = dict(dias=N_, total=len(s_), con_contacto=sum(f['estado'] == 'Con contacto' and len(re.sub(r'\D', '', f.get('celular') or '')) >= 8 for f in s_),
                                                          fuente=f'lista orgánica de {MESES[(m_ - 2) % 12]}, contactos con fecha 1 al {N_}-{(m_ - 2) % 12 + 1}')
    except Exception as e: print('  aviso: no se pudo calcular orgánico mismos días:', e)
    # 15-12-2026: conservar la comparación orgánica con los mismos días del mes anterior (cuadre con la PPT)
    try:
        _pp = os.path.join(DATA, f'seguimiento-{MES}.json')
        if os.path.exists(_pp):
            _prev = json.load(open(_pp)).get('organico', {}).get('mes_anterior_mismos_dias')
            if _prev and isinstance(out.get('organico'), dict) and 'mes_anterior_mismos_dias' not in out['organico']:
                out['organico']['mes_anterior_mismos_dias'] = _prev
    except Exception as e: print('  aviso: no se pudo conservar orgánico mismos días:', e)
    json.dump(out, open(os.path.join(DATA, f'seguimiento-{MES}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    idx_p = os.path.join(DATA, 'seguimiento-index.json')
    idx = json.load(open(idx_p)) if os.path.exists(idx_p) else []
    idx = [i for i in idx if i['mes'] != MES] + [dict(mes=MES, titulo=out['titulo'], hasta=hasta, completo=completo,
           gasto=kpi['gasto'], leads=kpi['leads'], conv_wa=kpi['conv_wa'], leads_form=kpi['leads_form'], cpl=kpi['cpl'],
           gasto_total=kpi['gasto_total'], directores=kpi['directores']['leads'], gasto_directores=kpi['directores']['gasto'],
           organico=out['organico'].get('total'), organico_contactados=out['organico'].get('con_contacto'), leads_cuenta=kpi['cuenta']['total'])]
    json.dump(sorted(idx, key=lambda i: i['mes'], reverse=True), open(idx_p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sc = [c for c in por_campana if c['comuna'] == SIN_COMUNA]
    print(f"{out['titulo']}: gasto ${kpi['gasto']:,} · leads {kpi['leads']} · CPL ${kpi['cpl'] or 0:,} · orgánico {out['organico']['estado']}"
          f" · sin comuna: {', '.join(c['campana'] for c in sc) or '—'}")

main()
