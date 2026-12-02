// Proxy de la planilla de leads de CyM (Google Sheets, gviz CSV) para el panel.
// 2-12-2026: solo las pestañas que usa el panel y, sin la clave del panel (cookie), sin teléfono ni correo
// y con el nombre abreviado. Las cifras del panel usan fecha, campaña, conjunto y anuncio: no cambian.
import { autenticado, abreviar } from './_acceso.js';

const SHEET_ID = '11lsrC9TrlAlKNJ4qIiBzsiEY1gTe_tomENTjmW0duwE';
const PERMITIDAS = new Set(['LAS CONDES', 'LA DEHESA', 'VITACURA', 'SCA', 'LA REINA', 'DEPARTAMENTOS', 'Gasto consolidado', 'Gasto Mayo', 'Gasto Junio']);
const PERSONALES = /^(phone_number|phone|tel[eé]fono|celular|e-?mail|correo)$/i;
const NOMBRES = /^(full_name|nombre|nombre completo)$/i; // ojo: «Nombre Campaña» NO es dato personal

function parseCSV(t) {
  const F = []; let f = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const h = t[i];
    if (q) { if (h === '"' && t[i + 1] === '"') { c += '"'; i++ } else if (h === '"') q = false; else c += h }
    else if (h === '"') q = true; else if (h === ',') { f.push(c); c = '' } else if (h === '\n') { f.push(c); F.push(f); f = []; c = '' } else if (h !== '\r') c += h;
  }
  if (c || f.length) { f.push(c); F.push(f) }
  return F;
}
const celda = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
// Correos y celulares escritos dentro de textos libres (comentarios, notas)
const ocultar = v => String(v ?? '').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '•••').replace(/(\+?\b56[\s.-]?)?\b9[\s.-]?\d{4}[\s.-]?\d{4}\b/g, '•••');

export default async function handler(req, res) {
  const { sheet } = req.query;
  if (!sheet) return res.status(400).json({ error: 'sheet param required' });
  if (!PERMITIDAS.has(sheet)) return res.status(404).json({ error: 'Pestaña no disponible' });

  // Cache-bust Google Sheets gviz endpoint to always get fresh data
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}&_=${Date.now()}`;

  try {
    const response = await fetch(url, { redirect: 'follow' });
    if (!response.ok) throw new Error('Google Sheets HTTP ' + response.status);
    let text = await response.text();
    if (!autenticado(req)) {
      const F = parseCSV(text);
      const cab = (F[0] || []).map(String);
      const borrar = cab.map(k => PERSONALES.test(k.trim()));
      const nombre = cab.map(k => NOMBRES.test(k.trim()));
      text = F.map((fila, i) => i === 0 ? fila.map(celda).join(',') : fila.map((v, j) => celda(borrar[j] ? '' : nombre[j] ? abreviar(v) : ocultar(v))).join(',')).join('\n');
    }
    // Sin caché compartida: la CDN no distingue cookies
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.status(200).send(text);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
