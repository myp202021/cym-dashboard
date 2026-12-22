// Captación de ejecutivos / directores (16-12-2026): postulantes de los formularios instantáneos de Meta de las campañas
// «Nuevo director …» (página CyM Propiedades), leídos en vivo con META_TOKEN_MYP (caché 5 min). No hay planilla: la fuente es
// el formulario mismo. Meta guarda los leads 90 días: lo anterior ya no se puede leer (el gasto y los resultados históricos
// salen de data/seguimiento-<mes>.json, campañas «Nuevo director …»).
//   GET /api/ejecutivos → { comunas:[…], leads:[…], por_mes:{comuna:{AAAA-MM:n}}, desde }
// 22-12-2026: con la clave del panel (cookie cym_panel) → datos completos; con ?publico=1 → mismas filas sin nombre, teléfono,
// correo ni CV (las cifras del panel no cambian); sin clave ni publico=1 → 401.
import { autenticado, publico, sinClave } from './_acceso.js';

const G = 'https://graph.facebook.com/v21.0/';
// Formulario de Meta → comuna del director que se busca (un formulario por comuna; las campañas de cada comuna lo reutilizan)
export const FORMULARIOS = [
  { id: '27970419952621133', comuna: 'La Dehesa', nombre: 'DIRECTOR LA DEHESA' },
  { id: '1587598006244303', comuna: 'Vitacura', nombre: 'DIRECTOR VITACURA' },
  { id: '1105797099052514', comuna: 'La Reina', nombre: 'DIRECTOR LA REINA' },
  { id: '1543822317573735', comuna: 'Departamentos', nombre: 'DIRECTOR DEPARTAMENTOS' },
];
let cache = null;

const fechaCL = v => new Date(v).toLocaleString('sv-SE', { timeZone: 'America/Santiago' }).slice(0, 16);
const campo = (l, re) => { const f = (l.field_data || []).find(x => re.test(x.name)); return f ? String((f.values || [])[0] ?? '').trim() : '' };
const bonito = s => { s = String(s || '').replace(/_/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : '' };

export async function leer(f) {
  let u = `${G}${f.id}/leads?fields=created_time,platform,is_organic,field_data&limit=500&access_token=${process.env.META_TOKEN_MYP}`, o = [];
  while (u) {
    const j = await (await fetch(u)).json();
    if (j.error) throw new Error(f.nombre + ': ' + j.error.message);
    o = o.concat(j.data || []); u = j.paging && j.paging.next;
  }
  return o.map(l => ({ ...l, comuna: f.comuna, formulario: f.nombre }));
}

export default async function handler(req, res) {
  if (!process.env.META_TOKEN_MYP) return res.status(500).json({ error: 'Falta META_TOKEN_MYP' });
  const conDatos = autenticado(req);
  if (!conDatos && !publico(req)) return sinClave(res);
  try {
    if (!cache || Date.now() - cache.t > 5 * 60 * 1000) cache = { t: Date.now(), L: (await Promise.all(FORMULARIOS.map(leer))).flat() };
    const leads = cache.L.map(l => {
      const x = {
        fecha: fechaCL(l.created_time), comuna: l.comuna, formulario: l.formulario,
        origen: l.platform === 'ig' ? 'Instagram' : l.platform === 'fb' ? 'Facebook' : (bonito(l.platform) || 'Meta'), organico: !!l.is_organic,
        nombre: conDatos ? campo(l, /full_name|nombre/) : '',
        experiencia: bonito(campo(l, /experiencia/)), vive_en: bonito(campo(l, /comuna/)), movilizacion: bonito(campo(l, /movilizaci/)),
        con_cv: !!campo(l, /cv|enlace/),
      };
      if (conDatos) { x.telefono = campo(l, /^phone_number$/); x.correo = campo(l, /email/); x.cv = campo(l, /cv|enlace/) }
      return x;
    }).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const por_mes = {};
    leads.forEach(l => { const m = (por_mes[l.comuna] = por_mes[l.comuna] || {}); m[l.fecha.slice(0, 7)] = (m[l.fecha.slice(0, 7)] || 0) + 1 });
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({
      leido: new Date(cache.t).toISOString(), con_datos: conDatos, comunas: FORMULARIOS.map(f => f.comuna),
      desde: leads.length ? leads[leads.length - 1].fecha.slice(0, 10) : null, total: leads.length, por_mes, leads,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
