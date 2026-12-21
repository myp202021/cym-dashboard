#!/usr/bin/env python3
"""
CyM — Meta por comuna SIN token de sistema (1 dic 2026).
META_TOKEN_MYP perdió el permiso sobre act_2505215759834007 (error #200 desde ~22 nov), así que el pagado se baja
desde el Ads Manager con la sesión de Chrome (subagente ~/.claude/agents/actualizador-meta-cym.md) en formato
compacto y este script lo convierte al mismo raw que deja meta-api.py: scripts/seguimiento/raw/cym-meta-<AAAA-MM>.json.

Formato compacto (lo arma el JS del subagente):
  {"m":"AAAA-MM","d":"desde","h":"hasta","N":[nombres],
   "a":[[campana_i,conjunto_i,anuncio_i,gasto,impresiones,alcance,clics,conv_wa,leads_form],...],   # nivel anuncio, mes m
   "x":[[campana_i,dia,gasto,impresiones,alcance,clics,conv_wa,leads_form],...],                       # nivel campaña por día
   "p":[...mismo formato que "a", mes anterior completo...]   (opcional; si falta se conserva el del raw existente)
   "cc":[[campana_i,gasto],...]   (opcional, 21-12-2026) gasto por campaña tal como lo muestra el Ads Manager
   "c":{"a":n_filas_a,"x":n_filas_x,"gasto":..,"wa":..,"form":..}}                                  # control calculado en la página

Valida: filas y totales = control; total por anuncio = total por día (gasto ±1 peso por fila, WA y formularios exactos).
Si algo no cuadra, sale con error y NO escribe nada.
Con "cc": Meta entrega el gasto por anuncio ya redondeado a pesos, así que la suma por anuncio puede quedar unos pesos
bajo el gasto de la campaña (21-12-2026: $21 en la cuenta). La diferencia de cada campaña se asigna a su anuncio de mayor
gasto, para que campaña, comuna y total queden iguales al Ads Manager. Diferencia mayor a 1 peso por anuncio = error.

Uso: python3 scripts/seguimiento/meta-chrome.py <archivo-compacto.json> [<archivo-compacto-mes-anterior.json>]
"""
import json, os, sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'scripts', 'seguimiento', 'raw')
ABR = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']


def cargar(p):
    d = json.load(open(p, encoding='utf-8'))
    N = d['N']
    n = lambda i: None if i is None or i < 0 else N[i]
    ads = [dict(campana=n(r[0]), conjunto=n(r[1]), anuncio=n(r[2]), gasto=r[3], impresiones=r[4], alcance=r[5],
                clics=r[6], conv_wa=r[7], leads_form=r[8], fecha=d['d']) for r in d['a']]
    dia = [dict(campana=n(r[0]), conjunto=None, anuncio=None, gasto=r[2], impresiones=r[3], alcance=r[4], clics=r[5],
                conv_wa=r[6], leads_form=r[7], fecha=f"{d['m']}-{int(r[1]):02d}") for r in d.get('x', [])]
    prev = [dict(campana=n(r[0]), conjunto=n(r[1]), anuncio=n(r[2]), gasto=r[3], impresiones=r[4], alcance=r[5],
                 clics=r[6], conv_wa=r[7], leads_form=r[8], fecha=None) for r in d['p']] if 'p' in d else None
    return d, ads, dia, prev


def tot(filas):
    return dict(gasto=sum(f['gasto'] for f in filas), wa=sum(f['conv_wa'] for f in filas), form=sum(f['leads_form'] for f in filas))


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    d, ads, dia, prev = cargar(sys.argv[1])
    errores = []
    c = d.get('c')
    if not c:
        errores.append('falta el bloque de control "c" (lo calcula la página)')
    else:
        ta = tot(ads)
        if c.get('a') != len(ads): errores.append(f"filas por anuncio {len(ads)} ≠ control {c.get('a')}")
        if c.get('x') != len(dia): errores.append(f"filas por día {len(dia)} ≠ control {c.get('x')}")
        for k in ('gasto', 'wa', 'form'):
            if c.get(k) != ta[k]: errores.append(f'{k} por anuncio {ta[k]} ≠ control {c.get(k)}')
    if dia:
        ta, td = tot(ads), tot(dia)
        if abs(ta['gasto'] - td['gasto']) > max(len(ads), len(dia)): errores.append(f"gasto anuncio {ta['gasto']} vs día {td['gasto']}")
        if ta['wa'] != td['wa'] or ta['form'] != td['form']: errores.append(f'leads anuncio {ta} vs día {td}')
    ajustes = []
    if d.get('cc'):
        N = d['N']
        for ci, g in d['cc']:
            fil = [f for f in ads if f['campana'] == N[ci]]
            res = g - sum(f['gasto'] for f in fil)
            if res == 0: continue
            if not fil or abs(res) > len(fil): errores.append(f'campaña {N[ci]}: gasto {g} y sus anuncios suman {g - res}'); continue
            max(fil, key=lambda f: f['gasto'])['gasto'] += res; ajustes.append(f'{N[ci]} {res:+d}')
        sin_cc = {f['campana'] for f in ads} - {N[ci] for ci, _ in d['cc']}
        if sin_cc: errores.append('campañas sin total en "cc": ' + ', '.join(sorted(sin_cc)))
    if len(sys.argv) > 2:
        dp, prev, _, _ = cargar(sys.argv[2])
        cp = dp.get('c') or {}
        tp = tot(prev)
        if cp.get('a') != len(prev) or cp.get('gasto') != tp['gasto']: errores.append(f'mes anterior no cuadra con su control: {tp} vs {cp}')
    if errores:
        sys.exit('NO CUADRA, no se escribe nada:\n- ' + '\n- '.join(errores))

    y, m = map(int, d['m'].split('-'))
    pm = 12 if m == 1 else m - 1
    p = os.path.join(RAW, f"cym-meta-{d['m']}.json")
    viejo = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    if os.path.exists(p):
        os.replace(p, os.path.join(RAW, f"respaldo-cym-meta-{d['m']}-al{d['h'][8:10]}{ABR[m-1]}-antes-chrome.json"))
    out = {'periodo': dict(desde=d['d'], hasta=d['h']),
           'generado': datetime.now(timezone.utc).isoformat(timespec='seconds'),
           'fuente': f"Ads Manager (Chrome, sesión M&P), {d['d']} a {d['h']} — actualizador-meta-cym",
           f'anuncios_{ABR[m-1]}': ads, f'diario_{ABR[m-1]}': dia,
           f'anuncios_{ABR[pm-1]}': prev if prev is not None else viejo.get(f'anuncios_{ABR[pm-1]}', [])}
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
    t = tot(ads)
    if ajustes: print('  redondeo de Meta asignado al anuncio de mayor gasto: ' + '; '.join(ajustes))
    print(f"{d['m']}: {len(ads)} anuncios, {len(dia)} filas diarias, gasto ${t['gasto']:,}, WA {t['wa']}, formularios {t['form']} → {p}")


if __name__ == '__main__':
    main()
