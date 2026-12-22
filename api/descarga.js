// Descarga Excel (.xlsx) de leads para los corredores (22-12-2026, pedido de Christopher). SOLO con la clave del panel
// (cookie cym_panel de /api/organico-detalle?accion=login o del link directo): sin ella responde 401.
//   GET /api/descarga?lista=form-vitacura&mes=AAAA-MM|todos     → formulario de venta Vitacura (planilla de leads, pestaña VITACURA)
//   GET /api/descarga?lista=form-la-dehesa&mes=AAAA-MM|todos    → formulario de venta La Dehesa (pestaña LA DEHESA)
//   GET /api/descarga?lista=ejecutivos-la-dehesa&mes=AAAA-MM|todos → postulantes «Nuevo director La Dehesa» (formulario DIRECTOR LA DEHESA,
//                                                                    en vivo desde Meta: guarda 90 días)
// Mismo criterio que el panel: formularios = campaña «Formulario - …» o formulario «FORMULARIO VENTA …»; el mes se toma de la fecha
// tal como la trae la planilla (así cuadra fila por fila con lo que muestra /seguimiento). Se agrega la hora de Chile aparte.
import ExcelJS from 'exceljs';
import { autenticado, sinClave } from './_acceso.js';
import { SHEET_ID, parseCSV } from './sheets.js';
import { FORMULARIOS, leer } from './ejecutivos.js';

const LISTAS = {
  'form-vitacura': { hoja: 'VITACURA', comuna: 'Vitacura', titulo: 'Formulario venta Vitacura' },
  'form-la-dehesa': { hoja: 'LA DEHESA', comuna: 'La Dehesa', titulo: 'Formulario venta La Dehesa' },
  'ejecutivos-la-dehesa': { formulario: 'La Dehesa', titulo: 'Nuevo director La Dehesa (postulantes)' },
};
const fechaCL = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('sv-SE', { timeZone: 'America/Santiago' }).slice(0, 16); };
const limpia = s => String(s ?? '').replace(/_/g, ' ').trim();
const plat = p => (p === 'ig' ? 'Instagram' : p === 'fb' ? 'Facebook' : limpia(p));

async function filasFormulario(L, mes) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(L.hoja)}&_=${Date.now()}`;
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error('Google Sheets HTTP ' + r.status);
  const F = parseCSV(await r.text()).filter(f => f.some(v => String(v).trim()));
  const cab = (F[0] || []).map(String);
  const c = (f, pre) => { const i = cab.findIndex(k => k.startsWith(pre)); return i < 0 ? '' : String(f[i] ?? '').trim(); };
  return F.slice(1)
    .filter(f => /^formularios?\s*-/i.test(c(f, 'campaign_name')) || /^formulario venta/i.test(c(f, 'form_name')))
    .filter(f => mes === 'todos' || c(f, 'created_time').startsWith(mes))
    .map(f => ({
      'Fecha y hora (Chile)': fechaCL(c(f, 'created_time')),
      'Fecha en la planilla': c(f, 'created_time').slice(0, 16).replace('T', ' '),
      'Nombre': c(f, 'full_name'), 'Teléfono': c(f, 'phone_number').replace(/^p:/, ''), 'Correo': c(f, 'email'),
      'Comuna': L.comuna, 'Campaña': c(f, 'campaign_name') || '(orgánico / sin campaña)',
      'Código propiedad': c(f, 'ad_name').slice(0, 4), 'Anuncio': c(f, 'ad_name'),
      'Qué busca': limpia(c(f, '¿qué_tipo')), 'Presupuesto (UF)': limpia(c(f, '¿cuál_es_su_presupuesto')),
      'Financiamiento': limpia(c(f, '¿cuál_es_tu_método')), 'Plazo de compra': limpia(c(f, '¿en_qué_plazo')),
      'Red': plat(c(f, 'platform')), 'Orgánico': /true/i.test(c(f, 'is_organic')) ? 'Sí' : 'No', 'ID lead Meta': c(f, 'id').replace(/^l:/, ''),
    }))
    .sort((a, b) => b['Fecha en la planilla'].localeCompare(a['Fecha en la planilla']));
}

async function filasEjecutivos(L, mes) {
  const F = FORMULARIOS.find(f => f.comuna === L.formulario);
  const campo = (l, re) => { const x = (l.field_data || []).find(d => re.test(d.name)); return x ? String((x.values || [])[0] ?? '').trim() : ''; };
  return (await leer(F))
    .map(l => ({
      'Fecha y hora (Chile)': fechaCL(l.created_time), 'Nombre': campo(l, /full_name|nombre/), 'Teléfono': campo(l, /^phone_number$/),
      'Correo': campo(l, /email/), 'Comuna buscada': F.comuna, 'Formulario': F.nombre, 'Experiencia en el rubro': limpia(campo(l, /experiencia/)),
      'Vive en': limpia(campo(l, /comuna/)), 'Movilización propia': limpia(campo(l, /movilizaci/)), 'CV': campo(l, /cv|enlace/),
      'Red': plat(l.platform), 'Orgánico': l.is_organic ? 'Sí' : 'No',
    }))
    .filter(x => mes === 'todos' || x['Fecha y hora (Chile)'].startsWith(mes))
    .sort((a, b) => b['Fecha y hora (Chile)'].localeCompare(a['Fecha y hora (Chile)']));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!autenticado(req)) return sinClave(res);
  const L = LISTAS[req.query.lista];
  if (!L) return res.status(400).json({ error: 'lista: ' + Object.keys(LISTAS).join(', ') });
  const mes = String(req.query.mes || 'todos');
  if (mes !== 'todos' && !/^\d{4}-\d{2}$/.test(mes)) return res.status(400).json({ error: 'mes=AAAA-MM o todos' });
  try {
    const filas = L.hoja ? await filasFormulario(L, mes) : await filasEjecutivos(L, mes);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'M&P'; wb.created = new Date();
    const ws = wb.addWorksheet('Leads', { views: [{ state: 'frozen', ySplit: 1 }] });
    const cols = filas.length ? Object.keys(filas[0]) : ['Sin leads'];
    ws.columns = cols.map(k => ({ header: k, key: k, width: Math.min(45, Math.max(12, k.length + 2, ...filas.map(f => String(f[k] ?? '').length + 2))) }));
    filas.forEach(f => ws.addRow(f));
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC8102E' } };
    if (filas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    const buf = await wb.xlsx.writeBuffer();
    const nombre = `cym-${req.query.lista}-${mes}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
    res.setHeader('X-Filas', String(filas.length));
    return res.status(200).send(Buffer.from(buf));
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
