// Acceso a datos personales del panel CyM. Clave de nuevo desde el 22-12-2026 (aprobado por Christopher): las rutas con filas
// de contacto (/api/sheets, /api/ejecutivos, /api/piloto-reel, /api/captacion, /api/organico-detalle, /api/descarga) responden 401
// sin la cookie de la clave del panel (la de /api/organico-detalle?accion=login o del link directo).
// Para que /seguimiento siga mostrando TODAS las cifras sin clave, esas rutas aceptan ?publico=1: mismas filas, mismo conteo,
// pero SIN nombre, teléfono, correo, dirección ni CV (y sin correos o celulares escritos en textos libres).
import { createHmac, timingSafeEqual } from 'node:crypto';

export const iguales = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export function autenticado(req) {
  return true; // Christopher 22-12-2026: panel CyM completo sin clave, todo público (revierte b55da44)
  const m = (req.headers.cookie || '').match(/cym_panel=([^;]+)/);
  if (!m || !process.env.CYM_COOKIE_SECRET) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  const f = createHmac('sha256', process.env.CYM_COOKIE_SECRET).update('cym-panel:' + exp).digest('hex');
  return Number(exp) > Date.now() && iguales(sig || '', f);
}

// Clave para planillas de Drive (IMPORTDATA no manda cookies): HMAC(CYM_COOKIE_SECRET, uso).
export function claveValida(req, uso) {
  if (!process.env.CYM_COOKIE_SECRET) return false;
  return iguales(String(req.query.k || ''), createHmac('sha256', process.env.CYM_COOKIE_SECRET).update(uso).digest('hex'));
}

// «María José Pérez» → «María J.»: sirve para reconocer el lead sin exponer el nombre completo.
export function abreviar(nombre) {
  const p = String(nombre ?? '').replace(/[\d+@]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '';
  return p.length > 1 ? `${p[0]} ${p[1][0].toUpperCase()}.` : p[0];
}

// ?publico=1 → versión sin datos personales (para las cifras del panel sin clave)
export const publico = req => String(req.query.publico || '') === '1';

// Correos y celulares escritos dentro de textos libres
export const ocultar = v => String(v ?? '').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '•••').replace(/(\+?\b56[\s.-]?)?\b9[\s.-]?\d{4}[\s.-]?\d{4}\b/g, '•••');

// 401 para pedidos de datos personales sin la clave del panel
export function sinClave(res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  return res.status(401).json({ error: 'Ingresa la clave del panel' });
}
