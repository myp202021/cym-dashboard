// Botón de WhatsApp en las respuestas del orgánico de CyM (15-12-2026, pedido de Christopher).
// Comentario en FB o IG → respuesta privada (DM) con botón; mensaje directo → respuesta en el mismo chat con botón.
// El botón abre cympropiedadeschile.cl/wa?… (cuenta el clic en el panel, pestaña Sitio web) → WhatsApp del director
// de la zona con el mensaje armado: código, comuna, casa o departamento y operación. Sin datos suficientes, /wa deja elegir.
// Modo (env META_BOTON_WA): vacío = apagado · 'simulacion' = arma la respuesta y no envía nada · 'prueba' = solo cuentas
// de META_BOT_PRUEBA · 'todos' = todas las personas (requiere acceso avanzado de Meta a pages_messaging e instagram_manage_messages).
const SITIO = 'https://www.cympropiedadeschile.cl';
const SLUG = { Vitacura: 'vitacura', 'La Dehesa': 'la-dehesa', 'San Carlos de Apoquindo': 'san-carlos-de-apoquindo', 'Las Condes': 'las-condes', 'La Reina': 'la-reina' };
// Mismos números que lib/sitio.ts (WHATSAPP_ZONA) del sitio y que derive_zona del agente: departamentos → Caro en cualquier comuna.
export const WHATSAPP_ZONA = { Vitacura: '56956994725', 'La Dehesa': '56966616220', 'San Carlos de Apoquindo': '56975474362', 'Las Condes': '56923884109', 'La Reina': '56923884109', Departamentos: '56993327318' };
export const CENTRAL = '56934018822';

export function modoBoton() { return ['simulacion', 'prueba', 'todos'].includes(process.env.META_BOTON_WA) ? process.env.META_BOTON_WA : null; }
export function botonPara(contacto) {
  const m = modoBoton();
  if (m === 'todos') return 'enviar';
  if (m === 'prueba') return (process.env.META_BOT_PRUEBA || '').split(',').map(x => x.trim()).includes(String(contacto)) ? 'enviar' : 'simular';
  return m === 'simulacion' ? 'simular' : null;
}

// Con código, quien escribe es comprador (el catálogo dice «Venta» porque la casa está a la venta) o arrendatario.
const op = d => d.codigo ? (/arriendo/i.test(d.operacion || '') ? 'arrendar' : 'comprar') : d.operacion === 'Venta' ? 'vender' : d.operacion === 'Arriendo' ? 'arrendar' : d.operacion === 'Compra' || d.codigo ? 'comprar' : '';
const tipo = d => /^dep/i.test(d.tipo || '') ? 'depto' : /casa/i.test(d.tipo || '') ? 'casa' : '';

// d = datos del lead (armaLead o respondeComentario): codigo, comuna, tipo, operacion.
export function enlaceWa(red, d, via) {
  const q = new URLSearchParams({ r: red === 'instagram' ? 'ig' : 'fb' });
  if (d.codigo) q.set('c', d.codigo);
  if (SLUG[d.comuna]) q.set('z', SLUG[d.comuna]);
  if (tipo(d)) q.set('t', tipo(d));
  if (op(d)) q.set('o', op(d));
  q.set('v', via);
  return SITIO + '/wa?' + q.toString();
}
export function destinoDe(d) {
  if (tipo(d) === 'depto') return { numero: WHATSAPP_ZONA.Departamentos, quien: 'al equipo de departamentos de CyM' };
  if (WHATSAPP_ZONA[d.comuna]) return { numero: WHATSAPP_ZONA[d.comuna], quien: 'al equipo de CyM en ' + d.comuna };
  return { numero: CENTRAL, quien: 'al equipo de CyM' };
}
export function textoBoton(d) {
  const { quien } = destinoDe(d);
  const que = d.codigo ? `por la ${tipo(d) === 'depto' ? 'propiedad' : 'casa'} código ${d.codigo}` : op(d) === 'vender' ? 'para vender tu propiedad' : '';
  const completo = d.codigo || (SLUG[d.comuna] && tipo(d) && op(d));
  return completo
    ? `¡Hola! Gracias por escribirnos ${que}. Toca el botón y escríbele por WhatsApp ${quien}: el mensaje ya va listo y te responden a la brevedad.`.replace(/\s+/g, ' ').replace(' escribirnos .', ' escribirnos.')
    : '¡Hola! Gracias por escribirnos. Toca el botón, cuéntanos en un paso qué buscas y te conectamos por WhatsApp con el equipo de CyM de tu zona.';
}
// Plantilla de botón (Messenger e Instagram): texto ≤ 640 caracteres, botón web_url ≤ 20 caracteres («Abrir WhatsApp»).
export function mensajeBoton(red, d, via) {
  return { attachment: { type: 'template', payload: { template_type: 'button', text: textoBoton(d).slice(0, 640), buttons: [{ type: 'web_url', url: enlaceWa(red, d, via), title: 'Abrir WhatsApp' }] } } };
}
// Si Meta no acepta la plantilla (p. ej. en una respuesta privada de Instagram), va el mismo texto con el enlace.
export function mensajeTexto(red, d, via) { return { text: textoBoton(d) + '\n' + enlaceWa(red, d, via) }; }

const G = 'https://graph.facebook.com/v25.0/';
async function post(recipient, message, tipoEnvio) {
  const body = { recipient, message };
  if (tipoEnvio) body.messaging_type = tipoEnvio;
  const r = await fetch(G + process.env.META_PAGE_ID + '/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.META_PAGE_TOKEN }, body: JSON.stringify(body) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error('boton ' + r.status + ' ' + (b.error?.message || '')); e.codigo = b.error?.code; throw e; }
  return b;
}
// comentario: { id } → respuesta privada; chat: { contacto } → respuesta en el chat (ventana de 24 h).
export async function enviaBoton(red, d, destino) {
  const via = destino.comentario ? 'comentario' : 'dm';
  const recipient = destino.comentario ? { comment_id: destino.comentario } : { id: destino.contacto };
  const tipoEnvio = destino.comentario ? null : 'RESPONSE';
  try { return { ...(await post(recipient, mensajeBoton(red, d, via), tipoEnvio)), forma: 'plantilla' }; }
  catch (e) {
    // Permiso o acceso: no sirve reintentar con texto. Plantilla no admitida: texto con enlace.
    if ([10, 200, 230, 551, 190].includes(e.codigo) || /permission|acceso|access/i.test(e.message)) throw e;
    return { ...(await post(recipient, mensajeTexto(red, d, via), tipoEnvio)), forma: 'texto' };
  }
}
