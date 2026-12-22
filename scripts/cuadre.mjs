#!/usr/bin/env node
// Control de cuadre del panel CyM (1-12-2026). Sin dependencias.
// Falla (exit 1) si algo del panel no cuadra consigo mismo o con sus fuentes:
//   1. seguimiento-YYYY-MM.json: venta por comuna + directores + pilotos = total de la cuenta; leads por comuna = total;
//      CPL = gasto / leads; WhatsApp + formulario = leads; mes anterior presente y con las mismas cifras del mes anterior.
//   2. JS inline de los HTML del panel compila (new vm.Script); los JSON de data/ se pueden leer.
//   3. plan-google-ia.json: tareas con nota, estados terminado/pendiente/atrasado coherentes con la fecha, fechas válidas,
//      metas iguales a las cifras del Reporte SEO y GEO (data/cifras-referencia.json).
//   4. piloto-reel.json: gasto igual al de Meta, leads y costo por lead coherentes (gasto / leads).
// Uso: node scripts/cuadre.mjs            (todo, incluida la consulta en vivo a /api/piloto-reel)
//      node scripts/cuadre.mjs --sin-red  (sin consultas a internet; lo usa Vercel antes de desplegar)
//      node scripts/cuadre.mjs --vercel   (para ignoreCommand de Vercel: exit 1 = desplegar, exit 0 = NO desplegar)
//      node scripts/cuadre.mjs --dir otra/carpeta   (revisa una copia de la carpeta del panel)
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const VERCEL = args.includes('--vercel')
const SIN_RED = VERCEL || args.includes('--sin-red')
const iDir = args.indexOf('--dir')
const RAIZ = iDir >= 0 ? path.resolve(args[iDir + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA = path.join(RAIZ, 'data')
const URL_PANEL = 'https://cym-dashboard-liart.vercel.app'
const TOL = 2 // pesos de tolerancia por redondeo

const errores = [], avisos = []
const err = (donde, msg) => errores.push(`${donde}: ${msg}`)
const aviso = (donde, msg) => avisos.push(`${donde}: ${msg}`)
const clp = n => '$' + Math.round(n).toLocaleString('es-CL')
const suma = (a, k) => (a || []).reduce((x, r) => x + (+r[k] || 0), 0)
const leer = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'))
const mesAnt = ym => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}` }

// Comunas que muestra la tabla «Inversión total en Meta» (seguimiento.html, cs6). Si aparece otra, el total del panel no cuadra.
const COMUNAS_PANEL = ['Vitacura', 'La Dehesa', 'Las Condes', 'SCA', 'La Reina', 'Departamentos']
// Primer mes con M&P: no tiene mes anterior con qué comparar.
const SIN_MES_ANTERIOR = ['2026-05']

// ── 0. Todos los JSON de data/ se pueden leer ──────────────────────────────────
for (const f of fs.readdirSync(DATA).filter(f => f.endsWith('.json'))) {
  try { leer(f) } catch (e) { err('data/' + f, 'JSON inválido (' + e.message + ')') }
}

// ── 1. Pagado: seguimiento-YYYY-MM.json ────────────────────────────────────────
const archivos = fs.readdirSync(DATA).filter(f => /^seguimiento-\d{4}-\d{2}\.json$/.test(f)).sort()
const meses = {}
for (const f of archivos) { try { meses[f.slice(12, 19)] = leer(f) } catch {} }
let indice = []
try { indice = leer('seguimiento-index.json') } catch {}

for (const [ym, d] of Object.entries(meses)) {
  const donde = `seguimiento-${ym}.json`, k = d.kpi || {}
  if (d.mes !== ym) err(donde, `el campo mes dice ${d.mes}`)
  const pc = d.por_comuna || [], dc = d.directores_por_comuna || [], camp = d.por_campana || []
  const dir = k.directores || {}, otros = k.gasto_otros || 0

  for (const r of pc.concat(dc)) if (!COMUNAS_PANEL.includes(r.comuna)) err(donde, `comuna «${r.comuna}» no está en la tabla del panel: su inversión no se vería y el total no cuadraría`)

  const gVenta = suma(pc, 'gasto'), gDir = suma(dc, 'gasto')
  if (Math.abs(gVenta - k.gasto) > TOL) err(donde, `inversión en venta por comuna suma ${clp(gVenta)} y el total de venta (kpi.gasto) es ${clp(k.gasto)}`)
  if (Math.abs(gDir - (dir.gasto || 0)) > TOL) err(donde, `inversión en directores por comuna suma ${clp(gDir)} y el total de directores es ${clp(dir.gasto || 0)}`)
  const totalPanel = gVenta + gDir + otros
  if (Math.abs(totalPanel - k.gasto_total) > TOL) err(donde, `venta ${clp(gVenta)} + directores ${clp(gDir)} + pilotos/otros ${clp(otros)} = ${clp(totalPanel)}, pero el total de la cuenta (kpi.gasto_total) es ${clp(k.gasto_total)}`)
  // leads de toda la cuenta = comunas (venta) + directores + pilotos = lo que muestra Meta
  if (k.cuenta) {
    const cu = k.cuenta, sumaCu = cu.venta + cu.directores + cu.pilotos
    if (cu.venta !== k.leads) err(donde, `cuenta.venta ${cu.venta} distinto de los leads de venta ${k.leads}`)
    if (cu.directores !== ((k.directores || {}).leads || 0)) err(donde, `cuenta.directores ${cu.directores} distinto de directores ${(k.directores || {}).leads}`)
    if (sumaCu !== cu.total) err(donde, `venta ${cu.venta} + directores ${cu.directores} + pilotos ${cu.pilotos} = ${sumaCu}, pero cuenta.total es ${cu.total}`)
    // 2 dic 2026 (Christopher): el total del panel ES lo que suma Meta (conversaciones + formularios de todas las campañas)
    if (cu.total !== cu.meta_suma) err(donde, `leads del panel ${cu.total} distinto de lo que suma Meta (${cu.meta_suma})`)
    const camp = d.por_campana || [], pil = camp.filter(c => c.tipo === 'Marca / otros').reduce((x, c) => x + (c.leads || 0), 0)
    if (camp.length && pil !== cu.pilotos) err(donde, `las campañas piloto suman ${pil} leads y cuenta.pilotos es ${cu.pilotos}`)
  }
  if (camp.length && Math.abs(suma(camp, 'gasto') - k.gasto_total) > TOL) err(donde, `las campañas suman ${clp(suma(camp, 'gasto'))} y el total de la cuenta es ${clp(k.gasto_total)}`)
  if (camp.length) {
    const otrosCamp = camp.filter(c => /otros|marca/i.test(c.tipo)).reduce((x, c) => x + c.gasto, 0)
    if (Math.abs(otrosCamp - otros) > TOL) err(donde, `campañas «Marca / otros» (pilotos) suman ${clp(otrosCamp)} y kpi.gasto_otros es ${clp(otros)}`)
    const dirCamp = camp.filter(c => /director/i.test(c.tipo)).reduce((x, c) => x + c.gasto, 0)
    if (Math.abs(dirCamp - (dir.gasto || 0)) > TOL) err(donde, `campañas de directores suman ${clp(dirCamp)} y el total de directores es ${clp(dir.gasto || 0)}`)
  }

  const lVenta = suma(pc, 'leads'), lDir = suma(dc, 'leads')
  if (lVenta !== k.leads) err(donde, `leads por comuna suman ${lVenta} y el total es ${k.leads}`)
  if (lDir !== (dir.leads || 0)) err(donde, `leads de directores por comuna suman ${lDir} y el total de directores es ${dir.leads || 0}`)
  if ((k.conv_wa || 0) + (k.leads_form || 0) !== k.leads) err(donde, `WhatsApp ${k.conv_wa} + formularios ${k.leads_form} ≠ leads ${k.leads} (la medición es conversaciones iniciadas + formularios)`)
  if (suma(pc, 'conv_wa') !== k.conv_wa) err(donde, `conversaciones de WhatsApp por comuna suman ${suma(pc, 'conv_wa')} y el total es ${k.conv_wa}`)
  if (suma(pc, 'leads_form') !== k.leads_form) err(donde, `formularios por comuna suman ${suma(pc, 'leads_form')} y el total es ${k.leads_form}`)
  for (const r of pc) if (r.conv_wa + r.leads_form !== r.leads) err(donde, `${r.comuna}: WhatsApp + formularios ≠ leads`)

  const cpl = (g, l) => l && g ? Math.round(g / l) : null // sin gasto (leads atribuidos a gasto de otro mes) → «—»
  const revCpl = (que, cplDato, g, l) => { const c = cpl(g, l); if (cplDato == null ? c != null : c == null || Math.abs(cplDato - c) > 1) err(donde, `${que}: costo por lead ${cplDato == null ? '—' : clp(cplDato)} y gasto/leads da ${c == null ? '—' : clp(c)}`) }
  revCpl('total', k.cpl, k.gasto, k.leads)
  revCpl('directores', dir.cpl, dir.gasto || 0, dir.leads || 0)
  for (const r of pc) revCpl(r.comuna, r.cpl, r.gasto, r.leads)
  for (const r of dc) revCpl('directores ' + r.comuna, r.cpl, r.gasto, r.leads)
  for (const r of camp) revCpl(r.campana, r.cpl, r.gasto, r.leads)

  // Canales (Formulario / WhatsApp)
  if (d.canales) {
    const cg = Object.values(d.canales).reduce((x, c) => x + (c.total?.gasto || 0), 0)
    const cl = Object.values(d.canales).reduce((x, c) => x + (c.total?.leads || 0), 0)
    if (Math.abs(cg - k.gasto) > TOL) err(donde, `canales suman ${clp(cg)} y el total de venta es ${clp(k.gasto)}`)
    if (cl !== k.leads) err(donde, `canales suman ${cl} leads y el total es ${k.leads}`)
  }
  // Serie diaria: el gasto debe cuadrar; los leads por día de Meta pueden no sumar exacto el total del mes (atribución), solo aviso
  if (d.serie_diaria?.length) {
    const sg = suma(d.serie_diaria, 'gasto'), sl = suma(d.serie_diaria, 'leads')
    if (Math.abs(sg - k.gasto) > TOL + d.serie_diaria.length) err(donde, `el gráfico diario suma ${clp(sg)} y el total de venta es ${clp(k.gasto)}`)
    // 3 dic 2026: el eje del gráfico diario no se salta días (un día sin gasto va con 0)
    { const fs = d.serie_diaria.map(x => x.fecha), falt = []
      for (let t = Date.parse(fs[0] + 'T00:00Z'), fin = Date.parse(d.hasta + 'T00:00Z'); t <= fin; t += 864e5) { const f = new Date(t).toISOString().slice(0, 10); if (!fs.includes(f)) falt.push(f) }
      if (falt.length) err(donde, `al gráfico diario le faltan días: ${falt.join(', ')}`) }
    if (sl !== k.leads) aviso(donde, `el gráfico diario suma ${sl} leads y el total del mes es ${k.leads} (Meta por día vs. mes completo; el total que se muestra es ${k.leads})`)
  }

  // Mes anterior
  const pm = mesAnt(ym), A = meses[pm]
  if (!SIN_MES_ANTERIOR.includes(ym)) {
    if (!A) err(donde, `falta seguimiento-${pm}.json para comparar con el mes anterior`)
    if (!d.mes_anterior) err(donde, 'falta el bloque mes_anterior')
    if (A && d.mes_anterior) {
      const ma = d.mes_anterior
      if (d.completo === false && ma.mismos_dias) {
        // mes en curso: contra lo REAL de los mismos días del mes anterior (diario de Meta), y el mes completo aparte
        const N = ma.mismos_dias, sd = (A.serie_diaria || []).slice(0, N)
        const g = sd.reduce((a, x) => a + x.gasto, 0), l = sd.reduce((a, x) => a + x.leads, 0)
        if (Math.abs(ma.gasto - g) > TOL || ma.leads !== l) err(donde, `mes_anterior (1–${N}) dice ${clp(ma.gasto)} · ${ma.leads}, y el diario de ${pm} suma ${clp(g)} · ${l}`)
        if (Math.abs(ma.gasto_mes - A.kpi.gasto) > TOL || ma.leads_mes !== A.kpi.leads) err(donde, `mes_anterior completo ${clp(ma.gasto_mes)} · ${ma.leads_mes} y ${pm} tiene ${clp(A.kpi.gasto)} · ${A.kpi.leads}`)
        const spc = A.serie_por_comuna || {}
        for (const r of pc) {
          const s2 = (spc[r.comuna] || []).slice(0, N)
          const g2 = s2.reduce((a, x) => a + x.gasto, 0), l2 = s2.reduce((a, x) => a + x.leads, 0)
          if (r.gasto_mes_anterior != null && Math.abs(r.gasto_mes_anterior - g2) > TOL) err(donde, `${r.comuna}: inversión 1–${N} del mes anterior ${clp(r.gasto_mes_anterior)} y el diario dice ${clp(g2)}`)
          if (r.leads_mes_anterior != null && r.leads_mes_anterior !== l2) err(donde, `${r.comuna}: leads 1–${N} del mes anterior ${r.leads_mes_anterior} y el diario dice ${l2}`)
        }
      } else {
      if (Math.abs(ma.gasto - A.kpi.gasto) > TOL || ma.leads !== A.kpi.leads || Math.abs((ma.cpl || 0) - (A.kpi.cpl || 0)) > 1)
        err(donde, `mes_anterior dice ${clp(ma.gasto)} · ${ma.leads} leads · CPL ${clp(ma.cpl || 0)}, pero ${pm} tiene ${clp(A.kpi.gasto)} · ${A.kpi.leads} · ${clp(A.kpi.cpl || 0)}`)
      const pa = Object.fromEntries((A.por_comuna || []).map(r => [r.comuna, r]))
      for (const r of pc) {
        const p = pa[r.comuna]
        if (r.gasto_mes_anterior != null && Math.abs(r.gasto_mes_anterior - (p?.gasto || 0)) > TOL) err(donde, `${r.comuna}: inversión del mes anterior ${clp(r.gasto_mes_anterior)} y ${pm} dice ${clp(p?.gasto || 0)}`)
        if (r.leads_mes_anterior != null && r.leads_mes_anterior !== (p?.leads || 0)) err(donde, `${r.comuna}: leads del mes anterior ${r.leads_mes_anterior} y ${pm} dice ${p?.leads || 0}`)
      }
      }
    }
  }

  // Índice de meses (pestañas del panel)
  const ix = indice.find(x => x.mes === ym)
  if (!ix) err('seguimiento-index.json', `falta ${ym} (no aparecería en el selector de meses)`)
  else for (const [a, b] of [['gasto', k.gasto], ['leads', k.leads], ['cpl', k.cpl], ['gasto_total', k.gasto_total], ['directores', dir.leads || 0], ['gasto_directores', dir.gasto || 0]])
    if (ix[a] !== b) err('seguimiento-index.json', `${ym}.${a} = ${ix[a]} y el mes dice ${b}`)
}
for (const x of indice) if (!meses[x.mes]) err('seguimiento-index.json', `lista ${x.mes} pero no existe seguimiento-${x.mes}.json`)

// ── 2. JS inline de los HTML compila ───────────────────────────────────────────
for (const f of fs.readdirSync(RAIZ).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(RAIZ, f), 'utf8')
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi
  let m, n = 0
  while ((m = re.exec(html))) {
    n++
    const atr = m[1]
    if (/\bsrc\s*=/i.test(atr) || !m[2].trim()) continue
    const tipo = (atr.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1]
    if (tipo && !/^(text\/javascript|module|application\/javascript)$/i.test(tipo)) continue
    const linea = html.slice(0, m.index).split('\n').length
    try { new vm.Script(m[2], { filename: `${f}#script${n}` }) }
    catch (e) {
      if (tipo === 'module' && /import|export|await/.test(e.message)) continue
      err(f, `el <script> nº ${n} (línea ${linea}) no compila: ${e.message} → el panel quedaría en «Cargando…»`)
    }
  }
}

// ── 3. Plan Google, IA y redes ─────────────────────────────────────────────────
const ESTADOS = ['terminado', 'pendiente', 'atrasado'] // regla de Christopher: solo estos tres, nunca «en curso»
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
let plan = null
try { plan = leer('plan-google-ia.json') } catch {}
if (plan) {
  const donde = 'plan-google-ia.json'
  const act = /^\d{4}-\d{2}-\d{2}$/.test(plan.actualizado || '') ? new Date(plan.actualizado + 'T12:00:00Z') : null
  if (!act || isNaN(act)) err(donde, `actualizado «${plan.actualizado}» no es una fecha AAAA-MM-DD`)
  // Plan de 90 días: 23-11-2026 al 17-02-2027. Fecha «d-m» sin año: nov y dic → 2026, el resto → 2027.
  const anio = act ? act.getUTCFullYear() : 2026
  const aFecha = (dd, mm, yy) => {
    const y = yy ? +yy : (mm >= 11 ? anio : anio + (act && act.getUTCMonth() >= 10 ? 1 : 0))
    const f = new Date(Date.UTC(y, mm - 1, dd, 12))
    return f.getUTCMonth() === mm - 1 && f.getUTCDate() === dd ? f : null
  }
  const INICIO = new Date(Date.UTC(2026, 10, 23, 12)) // lunes semana 1
  // Devuelve {ok, fin} — fin = último día del plazo (para saber si una tarea pendiente ya está atrasada)
  const fecha = s => {
    s = String(s ?? '').trim()
    let m
    if ((m = s.match(/^(\d{1,2})-(\d{1,2})(?:-(\d{4}))?$/))) { const f = aFecha(+m[1], +m[2], m[3]); return f ? { ok: true, fin: f } : { ok: false } }
    if ((m = s.match(/^(?:Desde )?[Ss]emana (\d{1,2})$/))) { const n = +m[1]; const fin = new Date(INICIO.getTime() + ((n - 1) * 7 + 4) * 864e5); return { ok: n >= 1 && n <= 13, fin: /^Desde/.test(s) ? null : fin } }
    if ((m = s.match(/^Cada (\w+)$/)) && DIAS.includes(m[1].toLowerCase())) return { ok: true, fin: null }
    if (MESES_C.includes(s.toLowerCase().slice(0, 3)) && s.length <= 10 && /^[A-Za-zé]+$/.test(s)) return { ok: true, fin: null }
    if (/^Con (el|la|los|las) \S+/.test(s)) return { ok: true, fin: null } // depende de otra cosa («Con el acceso»)
    return { ok: false }
  }
  let nT = 0
  for (const fr of plan.frentes || []) for (const t of fr.tareas || []) {
    nT++
    const q = `«${(t.tarea || '').slice(0, 60)}»`
    if (!t.tarea) err(donde, `tarea sin nombre en «${fr.nombre}»`)
    if (!t.quien) err(donde, `${q} sin responsable`)
    if (!t.nota || String(t.nota).trim().length < 15) err(donde, `${q} sin nota (cada tarea lleva explicación)`)
    if (!ESTADOS.includes(t.estado)) err(donde, `${q} con estado «${t.estado}»: solo terminado, pendiente o atrasado`)
    const f = fecha(t.fecha)
    if (!f.ok) err(donde, `${q} con fecha inválida «${t.fecha}»`)
    else if (act && f.fin) {
      if (t.estado === 'pendiente' && f.fin < new Date(act.getTime() - 12 * 36e5)) err(donde, `${q} sigue «pendiente» con fecha ${t.fecha}, ya vencida al ${plan.actualizado}: es «atrasado» o «terminado»`)
      if (t.estado === 'atrasado' && f.fin >= act) err(donde, `${q} está «atrasado» pero su fecha ${t.fecha} aún no llega`)
    }
  }
  if (!nT) err(donde, 'no tiene tareas')

  // Metas contra las cifras del Reporte SEO y GEO
  const metas = plan.metas || []
  for (const m of metas) {
    if (!m.metrica || !m.hoy || !m.meta) err(donde, `meta incompleta: ${JSON.stringify(m)}`)
    if (m.fecha && !fecha(m.fecha).ok) err(donde, `meta «${m.metrica}» con fecha inválida «${m.fecha}»`)
  }
  let ref = null
  try { ref = leer('cifras-referencia.json') } catch { err('cifras-referencia.json', 'no existe o no se puede leer: sin él no se pueden validar las metas') }
  if (ref) for (const r of ref.metas || []) {
    const m = metas.find(x => (x.metrica || '').toLowerCase().includes(r.metrica_contiene.toLowerCase()))
    const q = `meta «${r.metrica_contiene}»`
    if (!m) { err(donde, `${q} no está en el plan (debe estar: ${r.fuente})`); continue }
    if (r.hoy != null && !String(m.hoy).startsWith(r.hoy)) err(donde, `${q}: el plan dice hoy «${m.hoy}» y el ${r.fuente} dice «${r.hoy}»`)
    if (r.hoy_contiene) for (const s of [].concat(r.hoy_contiene)) if (!String(m.hoy).includes(s)) err(donde, `${q}: el plan dice hoy «${m.hoy}» y debería incluir «${s}» (${r.fuente})`)
    if (r.denominador != null) {
      const dm = String(m.meta).match(/de (\d+)/), dh = String(m.hoy).match(/de (\d+)/)
      if (!dm || +dm[1] !== r.denominador) err(donde, `${q}: la meta «${m.meta}» debe ser sobre ${r.denominador} (${r.fuente})`)
      if (!dh || +dh[1] !== r.denominador) err(donde, `${q}: hoy «${m.hoy}» debe ser sobre ${r.denominador} (${r.fuente})`)
    }
    if (r.meta != null && String(m.meta) !== r.meta) err(donde, `${q}: la meta es «${m.meta}» y lo acordado es «${r.meta}» (${r.fuente})`)
    if (r.fecha != null && m.fecha !== r.fecha) err(donde, `${q}: fecha «${m.fecha}» y la medición es del ${r.fecha} (${r.fuente})`)
  }
}

// ── 4. Piloto Reel Ale ─────────────────────────────────────────────────────────
let pil = null
try { pil = leer('piloto-reel.json') } catch {}
if (pil) {
  const donde = 'piloto-reel.json'
  const gasto = suma(pil.gasto, 'gasto')
  const porReel = Object.fromEntries(Object.keys(pil.reels || {}).map(k => [k, suma((pil.gasto || []).filter(g => g.reel === k), 'gasto')]))
  for (const g of pil.gasto || []) if (!pil.reels?.[g.reel]) err(donde, `gasto de un reel que no existe: «${g.reel}»`)
  const tope = (pil.presupuesto_diario || 0) * Object.keys(pil.reels || {}).length * (pil.dias || 0)
  if (tope && gasto > tope * 1.25) err(donde, `gasto ${clp(gasto)} supera en más de 25 % el tope del piloto ${clp(tope)}`)

  // Meta (medición acordada): la campaña PILOTO del mes en seguimiento-YYYY-MM.json
  const ym = (pil.gasto?.[0]?.desde || '').slice(0, 7)
  const camps = (meses[ym]?.por_campana || []).filter(c => /piloto reel/i.test(c.campana))
  const metaG = suma(camps, 'gasto'), metaL = suma(camps, 'leads')
  if (!camps.length) err(donde, `no encuentro la campaña «PILOTO Reel» en seguimiento-${ym}.json para cuadrar el gasto`)
  else if (Math.abs(metaG - gasto) > TOL) err(donde, `gasto por reel suma ${clp(gasto)} y Meta (seguimiento-${ym}.json) dice ${clp(metaG)}`)
  if (!pil.meta) err(donde, 'falta el bloque «meta» (leads de Meta: formularios + conversaciones de WhatsApp)')
  else {
    if (camps.length && pil.meta.leads !== metaL) err(donde, `meta.leads = ${pil.meta.leads} y Meta (seguimiento-${ym}.json) dice ${metaL}`)
    if ((pil.meta.formularios || 0) + (pil.meta.whatsapp || 0) !== pil.meta.leads) err(donde, `meta: formularios ${pil.meta.formularios} + WhatsApp ${pil.meta.whatsapp} ≠ leads ${pil.meta.leads}`)
    if (camps.length && (pil.meta.formularios !== suma(camps, 'leads_form') || pil.meta.whatsapp !== suma(camps, 'conv_wa'))) err(donde, `meta: formularios/WhatsApp no coinciden con seguimiento-${ym}.json (${suma(camps, 'leads_form')} / ${suma(camps, 'conv_wa')})`)
  }
  // Planilla (dueños con datos): total = suma por reel
  const pl = pil.planilla
  if (!pl) err(donde, 'falta el bloque «planilla» (leads de la planilla por reel)')
  else {
    const sr = Object.values(pl.por_reel || {}).reduce((x, n) => x + n, 0)
    if (sr !== pl.leads) err(donde, `planilla: por reel suma ${sr} y el total es ${pl.leads}`)
    for (const k of Object.keys(pl.por_reel || {})) if (!pil.reels?.[k]) err(donde, `planilla: reel «${k}» no existe`)
  }
  // Toda cifra «$N por lead» de la nota tiene que salir de gasto / leads (total o por reel, Meta o planilla)
  if (pil.nota) {
    const validos = []
    const add = (g, l) => { if (l) validos.push(Math.round(g / l)) }
    add(gasto, pil.meta?.leads); add(gasto, pl?.leads)
    for (const [k, g] of Object.entries(porReel)) add(g, pl?.por_reel?.[k])
    const num = s => +s.replace(/\./g, '')
    for (const m of pil.nota.matchAll(/\$([\d.]+) por lead/g)) {
      const v = num(m[1]), ok = validos.some(x => Math.abs(x - v) <= 1)
      // también vale si es el CPL de venta del mes (comparación con compradores)
      if (!ok && !(meses[ym] && Math.abs(meses[ym].kpi.cpl - v) <= 1)) err(donde, `la nota dice «$${m[1]} por lead» y no sale de gasto/leads (${validos.map(clp).join(', ')})`)
    }
    for (const m of pil.nota.matchAll(/\$([\d.]+) en \d+ días/g)) if (Math.abs(num(m[1]) - gasto) > TOL) err(donde, `la nota dice $${m[1]} gastados y el gasto suma ${clp(gasto)}`)
    for (const m of pil.nota.matchAll(/(\d+) leads de dueños/g)) if (pl && +m[1] !== pl.leads) err(donde, `la nota dice ${m[1]} leads de dueños y la planilla tiene ${pl.leads}`)
  }
}

// En vivo: /api/piloto-reel (planilla) debe tener los mismos leads que piloto-reel.json
if (pil?.planilla && !SIN_RED) {
  try {
    const r = await fetch(URL_PANEL + '/api/piloto-reel?publico=1', { signal: AbortSignal.timeout(20000) })
    const L = (await r.json()).leads || []
    if (L.length !== pil.planilla.leads) err('piloto-reel.json', `la planilla en vivo (/api/piloto-reel) tiene ${L.length} leads y piloto-reel.json dice ${pil.planilla.leads}`)
    for (const k of Object.keys(pil.planilla.por_reel || {})) { const n = L.filter(l => l.reel === k).length; if (n !== pil.planilla.por_reel[k]) err('piloto-reel.json', `reel «${k}»: ${n} leads en vivo y ${pil.planilla.por_reel[k]} en el JSON`) }
  } catch (e) { aviso('piloto-reel.json', 'no pude consultar /api/piloto-reel (' + e.message + '); se revisa en la próxima corrida') }
}

// ── Resultado ──────────────────────────────────────────────────────────────────
const log = VERCEL ? console.error : console.log
if (avisos.length) { log(`Avisos (${avisos.length}, no bloquean):`); avisos.forEach(a => log('  · ' + a)) }
if (errores.length) {
  log(`\nCUADRE CyM: ${errores.length} descuadre(s)`)
  errores.forEach(e => log('  ✗ ' + e))
  if (process.env.GITHUB_ACTIONS) errores.forEach(e => console.log('::error::' + e.replace(/\n/g, ' ')))
  if (VERCEL) { log('\nNo se despliega: arregla el cuadre primero.'); process.exit(0) }
  process.exit(1)
}
log(`CUADRE CyM OK · ${Object.keys(meses).length} meses de pagado, plan y piloto revisados`)
process.exit(VERCEL ? 1 : 0)
