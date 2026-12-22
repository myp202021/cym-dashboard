// Pilotos de captación de dueños (16-12-2026): leads de los formularios de Meta que llegan a 2 planillas de Google
// (creadas por M&P, lectura con enlace). Los ID de las planillas van en variables de Vercel (CYM_CAPTACION_CASAS_ID,
// CYM_CAPTACION_DEPTOS_ID), no en el código: el repo es público y las planillas tienen datos de contacto. El panel las lee en vivo por gviz CSV; caché de 60 s en la función.
//   GET /api/captacion?tipo=casas   → «Formulario 2 · Casas» (piloto La Dehesa / Lo Barnechea, directora Eugenia Olave)
//   GET /api/captacion?tipo=deptos  → «Formulario 1 · Departamentos» (cualquier comuna, ejecutiva Caro)
// 22-12-2026: con la clave del panel (cookie cym_panel) → datos completos; con ?publico=1 → mismas filas sin nombre, teléfono,
// correo ni dirección (las cifras del panel no cambian); sin clave ni publico=1 → 401.
// Si CyM agrega una columna de seguimiento (Estado, Captada, Gestión, Resultado…), se toma sola para la conversión.
import { autenticado, publico, sinClave } from './_acceso.js';

const PLANILLAS = {
  casas: { env: 'CYM_CAPTACION_CASAS_ID', nombre: 'Formulario 2 · Casas' },
  deptos: { env: 'CYM_CAPTACION_DEPTOS_ID', nombre: 'Formulario 1 · Departamentos' },
};
// Ejecutivo/director que recibe cada lead. Casas: por comuna de la casa (el piloto es La Dehesa → Eugenia);
// departamentos: siempre Caro.
const DIR_CASAS = [
  [/barnechea|dehesa|chicureo|farellones/, 'María Eugenia Olave', 'La Dehesa / Lo Barnechea'],
  [/vitacura/, 'Alejandro Ceballos', 'Vitacura'],
  [/san.?carlos|sca/, 'Benjamín Ceballos', 'San Carlos de Apoquindo'],
  [/las.?condes/, 'Anita Hernández', 'Las Condes'],
  [/la.?reina/, 'Anita Hernández', 'La Reina'],
];
const cache = {};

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
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const bonito = v => { const s = String(v ?? '').replace(/_/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : '' };
const fechaCL = v => {
  const d = new Date(v);
  if (isNaN(d)) return String(v || '').slice(0, 16).replace('T', ' ');
  return d.toLocaleString('sv-SE', { timeZone: 'America/Santiago' }).slice(0, 16);
};
const ESTADO_META = { created: 'Nuevo', '': 'Nuevo' };
const CAPTADA = /captad|exclusiv|firm|tomad|ganad|^si$|^s$/;

function filas(csv, tipo, conDatos) {
  const F = parseCSV(csv).filter(r => r.some(v => String(v).trim()));
  const cab = (F[0] || []).map(k => norm(k));
  const col = re => cab.findIndex(k => re.test(k));
  const i = {
    id: col(/^id$/), fecha: col(/^created time$/), anuncio: col(/^ad name$/), conjunto: col(/^adset name$/),
    campana: col(/^campaign name$/), formulario: col(/^form name$/), organico: col(/^is organic$/), plataforma: col(/^platform$/),
    comuna: col(/comuna/), direccion: col(/direccion/), nombre: col(/nombre|full name/), tel: col(/telefono|phone/),
    correo: col(/correo|e ?mail/), estadoMeta: col(/^lead status$/),
    seguimiento: col(/^(estado|captad|captacion|gestion|resultado|seguimiento)/),
  };
  const v = (r, k) => (i[k] >= 0 ? String(r[i[k]] ?? '').trim() : '');
  filas.seguimiento = i.seguimiento >= 0;
  return F.slice(1).filter(r => v(r, 'id') || v(r, 'fecha')).map(r => {
    const com = v(r, 'comuna'), nc = norm(com);
    let ejecutivo, zona;
    if (tipo === 'deptos') { ejecutivo = 'Caro (Departamentos)'; zona = bonito(com) || 'Sin dato' }
    else {
      const m = DIR_CASAS.find(([re]) => re.test(nc));
      ejecutivo = m ? m[1] : 'Central CyM'; zona = m ? m[2] : (bonito(com) || 'Sin dato');
    }
    const plat = norm(v(r, 'plataforma'));
    const seg = v(r, 'seguimiento');
    const fila = {
      fecha: fechaCL(v(r, 'fecha')), comuna: zona, comuna_original: bonito(com), piloto: tipo === 'casas' ? /barnechea|dehesa/.test(nc) : true,
      ejecutivo, origen: plat === 'ig' ? 'Instagram' : plat === 'fb' ? 'Facebook' : (bonito(v(r, 'plataforma')) || 'Meta'),
      organico: /true|1|si/.test(norm(v(r, 'organico'))), campana: v(r, 'campana'), conjunto: v(r, 'conjunto'), anuncio: v(r, 'anuncio'),
      estado: seg || ESTADO_META[norm(v(r, 'estadoMeta'))] || bonito(v(r, 'estadoMeta')),
      captada: seg ? CAPTADA.test(norm(seg)) : false,
      nombre: conDatos ? v(r, 'nombre') : '',
    };
    if (conDatos) { fila.telefono = v(r, 'tel').replace(/^p:/, ''); fila.correo = v(r, 'correo'); fila.direccion = v(r, 'direccion') }
    return fila;
  }).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export default async function handler(req, res) {
  const tipo = req.query.tipo;
  const P = PLANILLAS[tipo];
  if (!P) return res.status(400).json({ error: 'tipo debe ser casas o deptos' });
  const conDatos = autenticado(req);
  if (!conDatos && !publico(req)) return sinClave(res);
  const ID = process.env[P.env];
  if (!ID) return res.status(500).json({ error: 'Falta la variable ' + P.env });
  try {
    let c = cache[tipo];
    if (!c || Date.now() - c.t > 60000) {
      const url = `https://docs.google.com/spreadsheets/d/${ID}/gviz/tq?tqx=out:csv&gid=0&_=${Date.now()}`;
      const r = await fetch(url, { redirect: 'follow' });
      if (!r.ok) throw new Error('Google Sheets HTTP ' + r.status);
      c = cache[tipo] = { t: Date.now(), csv: await r.text() };
    }
    const L = filas(c.csv, tipo, conDatos);
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({
      tipo, planilla: P.nombre, ...(conDatos ? { url: `https://docs.google.com/spreadsheets/d/${ID}/edit` } : {}), leido: new Date(c.t).toISOString(),
      con_datos: conDatos, con_seguimiento: filas.seguimiento, total: L.length, leads: L,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
