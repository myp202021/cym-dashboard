#!/usr/bin/env node
// Arma data/cifras-referencia.json con las cifras del Reporte SEO y GEO de CyM, para que scripts/cuadre.mjs
// compare las metas del plan (plan-google-ia.json) contra la misma fuente que ve el cliente en mulleryperez.cl/cym.
// Corre en el Mac (GitHub Actions no tiene acceso al bucket privado reportes-seo):
//   node scripts/cuadre-referencia.mjs [AAAA-MM]
// Fuentes: ~/myp-daily-agent/tmp/reportes-seo/cym/<AAAA-MM>.json (copia local exacta de reportes-seo/cym/<AAAA-MM>.json
// que sube recolectar.mjs) y ~/myp-daily-agent/data/reportes-pendientes.json (pendientes del reporte).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const AG = path.join(os.homedir(), 'myp-daily-agent')
const dir = path.join(AG, 'tmp', 'reportes-seo', 'cym')
// El último mes que tenga búsquedas medidas (el mes en curso parte vacío)
const pedidos = process.argv[2] ? [process.argv[2]] : fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).sort().reverse().map(f => f.slice(0, 7))
let ym, R
for (const m of pedidos) { const r = JSON.parse(fs.readFileSync(path.join(dir, m + '.json'), 'utf8')); if (r.seguimiento?.busquedas?.length) { ym = m; R = r; break } }
if (!R) { console.error('No encuentro un Reporte SEO y GEO de CyM con búsquedas medidas en ' + dir); process.exit(1) }

const B = R.seguimiento.busquedas, P = R.seguimiento.preguntasIA || []
const pos = b => b.gsc?.posicion
const sinMarca = B.filter(b => b.tipo !== 'marca')
const top10 = B.filter(b => pos(b) != null && pos(b) <= 10).length
const top3SM = sinMarca.filter(b => pos(b) != null && pos(b) <= 3).length
// «Recomienda» = aparece en la lista de la IA (posición numérica), igual que el reporte
const gpt = P.filter(p => p.chatgpt != null).length, gem = P.filter(p => p.gemini != null).length
const fIA = (R.seguimiento.medicion || '').split('-').reverse().slice(0, 2).map(Number).join('-') // 2026-11-20 → 20-11
const fuente = `Reporte SEO y GEO de CyM ${ym} (generado ${R.generado.slice(0, 10)})`

const metas = [
  { metrica_contiene: 'top 10 de Google', hoy: `${top10} de ${B.length}`, denominador: B.length, fuente },
  { metrica_contiene: 'top 3 de Google', hoy: `${top3SM} de ${sinMarca.length}`, denominador: sinMarca.length, fuente },
  { metrica_contiene: 'ChatGPT y Gemini', hoy: `${gpt + gem} de ${P.length * 2}`, hoy_contiene: [`ChatGPT ${gpt} de ${P.length}`, `Gemini ${gem} de ${P.length}`], denominador: P.length * 2, fecha: fIA, fuente },
]

// Pendientes del reporte (mismo texto que ve el cliente)
const pend = JSON.parse(fs.readFileSync(path.join(AG, 'data', 'reportes-pendientes.json'), 'utf8')).cym || {}
const textos = [...(pend.cliente || []), ...(pend.nosotros || [])].map(x => x.texto).join(' \n ')
const fp = `Reporte SEO y GEO de CyM, pendientes al ${pend.actualizado}`
let m
if ((m = textos.match(/reseñas \((\d+) hoy, meta (\d+)\)/))) metas.push({ metrica_contiene: 'Reseñas en Google', hoy: m[1], meta: m[2], fuente: fp })
if ((m = textos.match(/con las ([\d.]+) propiedades/))) metas.push({ metrica_contiene: 'Propiedades en el sitio', hoy: m[1].replace(/\./g, ''), fuente: fp })
if ((m = textos.match(/mapa del sitio de ([\d.]+) páginas/))) metas.push({ metrica_contiene: 'sitemap', hoy_contiene: [m[1].replace(/\./g, '')], fuente: fp })

const out = {
  _nota: 'Lo genera scripts/cuadre-referencia.mjs desde el Reporte SEO y GEO (no editar a mano). scripts/cuadre.mjs valida las metas de plan-google-ia.json contra estas cifras.',
  generado: new Date().toISOString(),
  reporte: { mes: ym, generado: R.generado, busquedas: B.length, sin_marca: sinMarca.length, top10, top3_sin_marca: top3SM, preguntas_ia: P.length, chatgpt: gpt, gemini: gem, medicion_ia: R.seguimiento.medicion },
  metas,
}
const destino = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'cifras-referencia.json')
fs.writeFileSync(destino, JSON.stringify(out, null, 1) + '\n')
console.log('cifras-referencia.json ←', fuente)
metas.forEach(x => console.log('  ', x.metrica_contiene, '→', x.hoy ?? x.hoy_contiene, x.meta ? 'meta ' + x.meta : ''))
