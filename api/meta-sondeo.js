// Revisa cada 15 min mensajes de Messenger y comentarios de Facebook e Instagram de CyM de CUALQUIER persona, por lectura de la API.
// Meta no entrega por webhook a personas sin rol mientras la app no esté aprobada; leer sí se puede. Las respuestas salen de las automatizaciones de Business Suite.
// Idempotente: cada lead se avisa una sola vez y solo con teléfono. Sin teléfono no va al director: se le insiste por Messenger.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buscaTelefono, buscaCodigo, buscaComuna, directorDe, fichaEn, tema, comentarioVale, esConsulta } from './_bot-cym.js';
import { avisaLead } from './_aviso-cym.js';
import { botonPara, enviaBoton, mensajeBoton, enlaceWa, destinoDe } from './_boton-wa.js';

const INICIO = '2026-11-03T18:48:00Z'; // nada anterior a esta fecha se avisa
const MIN = 60 * 1000, HORA = 60 * MIN;
export const INSISTE = [
  'Hola, para que el director de CyM te pueda contactar necesito tu teléfono. ¿Me lo dejas por aquí? (ej: 9 1234 5678)',
  'Sin tu teléfono el director de CyM no te puede llamar. Si te sigue interesando, escríbelo aquí y te contactamos a la brevedad.',
];
// Comentario con consulta que la automatización de Business Suite no contestó (no tenía palabra clave).
export const RESPUESTA_COMENTARIO = () => `¡Hola! Dame tu celular y la comuna que buscas, y te contacta una ejecutiva de esa zona 🏠`;
const MAX_RESPUESTAS = 5; // por revisión
const G = 'https://graph.facebook.com/v25.0/';
const SB = () => ({ apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json' });
// Corre fn sobre cada elemento con a lo más n en paralelo (la versión en serie pasaba los 60 s de Vercel y daba 504).
async function enParalelo(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
const VENTANA_DIAS = 21; // la revisión normal mira solo las últimas 3 semanas (lo anterior ya quedó guardado y avisado)
const normal = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

async function api(ruta, q = {}) {
  const u = new URL(G + ruta);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { Authorization: 'Bearer ' + process.env.META_PAGE_TOKEN } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(ruta.split('/').pop() + ' ' + r.status + ' ' + (d.error?.message || ''));
  return d;
}

// Devuelve [{ plataforma, contacto_id, nombre, origen, mensajes:[{mid,fecha,texto,saliente}], contexto }]
async function leeMessenger(desde, errores) {
  const pag = process.env.META_PAGE_ID, out = [];
  const { data = [] } = await api(pag + '/conversations', { fields: 'updated_time,participants', limit: 25 });
  await enParalelo(data.filter(c => new Date(c.updated_time) >= desde), 8, async c => {
    try {
      const { data: ms = [] } = await api(c.id + '/messages', { fields: 'id,created_time,from{id,name},message', limit: 25 });
      const otro = (c.participants?.data || []).find(p => p.id !== pag);
      if (!otro) return;
      out.push({ plataforma: 'messenger', contacto_id: otro.id, nombre: otro.name || null, origen: 'mensaje', contexto: '',
        mensajes: ms.filter(m => new Date(m.created_time) >= desde).map(m => ({ mid: m.id, fecha: m.created_time, texto: m.message || '', saliente: m.from?.id === pag })) });
    } catch (e) { errores.push(e.message); }
  });
  return out;
}
async function leeComentariosFb(desde) {
  const pag = process.env.META_PAGE_ID, out = [];
  const { data = [] } = await api(pag + '/feed', { fields: 'message,comments.limit(50){id,from{id,name},message,created_time,comments.limit(10){id,from{id},message,created_time}}', limit: 50 });
  for (const p of data) for (const c of p.comments?.data || []) {
    if (c.from?.id === pag || new Date(c.created_time) < desde || !comentarioVale(c.message) || !esConsulta(c.message)) continue;
    const res = (c.comments?.data || []).filter(r => r.from?.id === pag);
    out.push({ plataforma: 'messenger', contacto_id: c.from?.id || 'fb_' + c.id, nombre: c.from?.name || null, origen: 'comentario', contexto: p.message || '',
      mensajes: [{ mid: 'c_' + c.id, id: c.id, fecha: c.created_time, texto: c.message, comentario: true, respondido: res.length > 0 }, ...res.map(r => ({ mid: 'r_' + r.id, fecha: r.created_time, texto: r.message, saliente: true, comentario: true }))] });
  }
  return out;
}
async function leeComentariosIg(desde) {
  const out = [];
  const { data = [] } = await api(process.env.META_IG_ID + '/media', { fields: 'caption,comments.limit(50){id,from{id,username},text,timestamp,replies.limit(10){id,from{id},text,timestamp}}', limit: 50 });
  for (const p of data) for (const c of p.comments?.data || []) {
    if (c.from?.id === process.env.META_IG_ID || new Date(c.timestamp) < desde || !comentarioVale(c.text) || !esConsulta(c.text)) continue;
    const res = (c.replies?.data || []).filter(r => r.from?.id === process.env.META_IG_ID);
    out.push({ plataforma: 'instagram', contacto_id: c.from?.id || 'ig_' + c.id, nombre: c.from?.username || null, origen: 'comentario', contexto: p.caption || '',
      mensajes: [{ mid: 'c_' + c.id, id: c.id, fecha: c.timestamp, texto: c.text, comentario: true, respondido: res.length > 0 }, ...res.map(r => ({ mid: 'r_' + r.id, fecha: r.timestamp, texto: r.text, saliente: true, comentario: true }))] });
  }
  return out;
}
// Comentarios que solo llegaron por webhook (por ejemplo, en un anuncio): la lectura de publicaciones no los ve.
async function leeDeWebhook(desde, vistos) {
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/meta_mensajes?cliente=eq.cym&mid=like.c_*&enviado_en=gte.${desde.toISOString()}&select=mid,plataforma,contacto_id,enviado_en,texto,raw&limit=200`, { headers: SB() });
  if (!r.ok) throw new Error('webhook ' + r.status);
  const out = [];
  await enParalelo(await r.json(), 10, async f => {
    if (vistos.has(f.mid)) return;
    const texto = (f.texto || '').replace(/^\[comentario\] /, ''), id = f.mid.slice(2), v = f.raw || {};
    if (!comentarioVale(texto) || !esConsulta(texto)) return;
    const ig = f.plataforma === 'instagram', propia = ig ? process.env.META_IG_ID : process.env.META_PAGE_ID;
    const media = v.media?.id || v.post_id;
    const [contexto, res] = await Promise.all([media ? api(media, { fields: ig ? 'caption' : 'message' }).then(m => m.caption || m.message || '').catch(() => '') : '', api(id, { fields: ig ? 'replies.limit(10){id,from{id},text,timestamp}' : 'comments.limit(10){id,from{id},message,created_time}' }).then(x => ((ig ? x.replies : x.comments)?.data || []).filter(y => y.from?.id === propia)).catch(() => [])]);
    out.push({ plataforma: f.plataforma, contacto_id: f.contacto_id, nombre: v.from?.username || v.from?.name || null, origen: 'comentario', contexto,
      mensajes: [{ mid: f.mid, id, fecha: f.enviado_en, texto, comentario: true, respondido: res.length > 0 }, ...res.map(y => ({ mid: 'r_' + y.id, fecha: y.timestamp || y.created_time, texto: y.text || y.message, saliente: true, comentario: true }))] });
  });
  return out;
}
// Qué comentarios toca contestar: con consulta, sin respuesta de CyM, entre 20 min (para dar tiempo a la automatización) y 72 h, de 8 a 22 h de Chile.
export function comentariosPorContestar(d, mensajes, ahora) {
  if (d.telefono) return [];
  const hora = Number(new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: 'numeric', hourCycle: 'h23' }).format(ahora));
  if (hora < 8 || hora >= 22) return [];
  return mensajes.filter(m => m.comentario && !m.saliente && m.id && !m.respondido && !(d.contestados || []).includes(m.id) && esConsulta(m.texto)
    && ahora - new Date(m.fecha).getTime() >= 20 * MIN && ahora - new Date(m.fecha).getTime() < 72 * HORA);
}

// Botón de WhatsApp (15-12-2026): a qué comentarios o chats les toca. Comentario: respuesta privada, una por comentario,
// hasta 48 h (Meta permite 7 días). Chat de Messenger: una vez por conversación cada 24 h, si CyM no contestó a mano.
const MAX_BOTONES = 10; // por revisión
export function botonesPorEnviar(d, l, ahora) {
  const hechos = d.boton_wa || [], out = [];
  for (const m of l.mensajes) if (m.comentario && !m.saliente && m.id && !hechos.includes(m.id) && esConsulta(m.texto) && ahora - new Date(m.fecha).getTime() < 48 * HORA) out.push({ comentario: m.id, via: 'comentario' });
  const chat = l.mensajes.filter(m => !m.comentario && m.texto).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  const ultimo = chat[chat.length - 1];
  if (l.plataforma === 'messenger' && ultimo && !ultimo.saliente && ahora - new Date(ultimo.fecha).getTime() < 24 * HORA && ahora - (d.boton_wa_dm_en || 0) >= 24 * HORA)
    out.push({ contacto: l.contacto_id, via: 'dm' });
  return out;
}
async function contestaComentario(plataforma, id, texto) {
  const r = await fetch(G + id + (plataforma === 'instagram' ? '/replies' : '/comments'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.META_PAGE_TOKEN }, body: JSON.stringify({ message: texto }) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('contestar ' + r.status + ' ' + (b.error?.message || ''));
  return b.id;
}

// Junta por persona lo que dijo y arma los datos del lead.
export function armaLead(l, previos, catalogo) {
  const entrantes = l.mensajes.filter(m => !m.saliente && m.texto);
  const texto = entrantes.map(m => m.texto).join(' \n ');
  const n = normal(texto);
  let d = { ...previos, origen: previos.origen || l.origen };
  d.nombre = d.nombre || l.nombre;
  d.telefono = buscaTelefono(texto) || d.telefono || null;
  const cod = buscaCodigo(texto, catalogo) || buscaCodigo(l.contexto, catalogo) || d.codigo;
  if (cod) d = fichaEn(d, cod, catalogo);
  d.comuna = d.comuna || buscaComuna(texto) || buscaComuna(l.contexto) || null;
  const tipoEn = x => /\b(depto|departamento)\b/.test(x) ? 'Departamento' : /\bcasa\b/.test(x) ? 'Casa' : null;
  if (!d.tipo) d.tipo = tipoEn(n) || tipoEn(normal(l.contexto));
  if (!d.operacion) d.operacion = /arriend|alquil/.test(n) ? 'Arriendo' : /vender|tasar|tasacion/.test(n) ? 'Venta' : /compr/.test(n) ? 'Compra' : null;
  const c = entrantes.find(m => m.comentario);
  if (c) d.comentario = c.texto.slice(0, 300);
  d.consulta = texto.slice(0, 500);
  if (l.contexto) d.publicacion_texto = l.contexto.replace(/\s+/g, ' ').slice(0, 200);
  d.director = directorDe(d);
  d.tema = tema(d);
  return d;
}
export function decideAviso(d) {
  return d.telefono && !d.avisado_tel ? 'telefono' : null;
}
// Qué insistencia toca enviar por chat, o null. Máximo 2, dentro de 24 h, de 8 a 22 h de Chile; si alguien de CyM ya respondió a mano, no se mete.
export function decideInsistencia(d, mensajes, ahora) {
  if (d.telefono) return null;
  const hechas = d.insistencias || 0;
  if (hechas >= INSISTE.length || (d.insiste_fallos || 0) >= 3) return null;
  const chat = mensajes.filter(m => !m.comentario && m.texto);
  const entrantes = chat.filter(m => !m.saliente).map(m => new Date(m.fecha).getTime());
  if (!entrantes.length) return null;
  const ultima = Math.max(...entrantes);
  if (ahora - ultima >= 24 * HORA) return null;
  if (chat.filter(m => m.saliente && !INSISTE.includes(m.texto)).length > 1) return null; // la automática es una; más que eso, es una persona
  if (ahora - Math.max(ultima, d.insiste_en || 0) < (hechas ? 4 * HORA : 10 * MIN)) return null;
  const hora = Number(new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: 'numeric', hourCycle: 'h23' }).format(ahora));
  if (hora < 8 || hora >= 22) return null;
  return INSISTE[hechas];
}
async function enviaChat(contacto, texto) {
  const r = await fetch(G + process.env.META_PAGE_ID + '/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.META_PAGE_TOKEN }, body: JSON.stringify({ recipient: { id: contacto }, messaging_type: 'RESPONSE', message: { text: texto } }) });
  if (!r.ok) throw new Error('insistir ' + r.status + ' ' + (await r.text()).slice(0, 200));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  // Sin clave: solo dispara una revisión idempotente y responde conteos, nunca datos de personas.
  const seco = req.query.seco === '1'; // solo cuenta: no guarda ni envía
  const prueba_ = req.query.prueba === '1'; // revisa UN lead real con teléfono: correo solo a Christopher y luego borra lo guardado
  const desde = new Date((seco || prueba_) && req.query.desde ? req.query.desde : Math.max(new Date(INICIO).getTime(), Date.now() - VENTANA_DIAS * 24 * HORA));
  const catalogo = (() => { try { return JSON.parse(readFileSync(join(process.cwd(), 'data', 'propiedades-catalogo.json'), 'utf8')).codigos || {}; } catch { return {}; } })();
  const errores = [], fuentes = {};
  const lee = async (nombre, fn) => { try { const x = await fn(); fuentes[nombre] = x.length; return x; } catch (e) { errores.push(nombre + ': ' + e.message); fuentes[nombre] = 'error'; return []; } };
  const [lm, lf, li] = await Promise.all([lee('messenger', () => leeMessenger(desde, errores)), lee('comentarios_fb', () => leeComentariosFb(desde)), lee('comentarios_ig', () => leeComentariosIg(desde))]);
  const leidos = [...lm, ...lf, ...li];
  const vistos = new Set(leidos.flatMap(l => l.mensajes.map(m => m.mid)));
  leidos.push(...await lee('comentarios_webhook', () => leeDeWebhook(desde, vistos)));

  const porPersona = {};
  for (const l of leidos) {
    // En Facebook el comentario y el chat traen ids distintos para la misma persona: se unen por nombre, y manda el id del chat.
    const k = l.plataforma + '|' + (l.plataforma === 'messenger' && l.nombre ? 'n:' + normal(l.nombre) : l.contacto_id);
    const p = porPersona[k] ||= { ...l, mensajes: [] };
    if (l.origen === 'mensaje') p.contacto_id = l.contacto_id;
    p.mensajes.push(...l.mensajes);
    if (l.origen === 'comentario') p.origen = 'comentario';
    p.contexto = [p.contexto, l.contexto].filter(Boolean).join(' ');
  }
  const prueba = (process.env.META_BOT_PRUEBA || '').split(',').map(x => x.trim());
  const resumen = { fuentes, personas: 0, guardados: 0, avisos: 0, con_telefono: 0, errores };
  const ahora = Date.now();
  let contestados = 0;
  let personas = Object.values(porPersona);
  if (prueba_) personas = personas.filter(l => armaLead(l, {}, catalogo).telefono).slice(0, 1);
  await enParalelo(personas, 8, async l => {
    if (!l.mensajes.some(m => !m.saliente && m.texto)) return;
    resumen.personas++;
    const primer = Math.min(...l.mensajes.filter(m => !m.saliente).map(m => new Date(m.fecha).getTime()));
    const q = `?cliente=eq.cym&plataforma=eq.${l.plataforma}&contacto_id=eq.${encodeURIComponent(l.contacto_id)}&select=*`;
    if (seco) {
      const dSeco = armaLead(l, {}, catalogo);
      if (dSeco.telefono) resumen.con_telefono++;
      resumen.comentarios_respondidos = (resumen.comentarios_respondidos || 0) + l.mensajes.filter(m => m.comentario && !m.saliente && m.respondido).length;
      if (!prueba.includes(l.contacto_id)) resumen.por_contestar = (resumen.por_contestar || 0) + comentariosPorContestar(dSeco, l.mensajes, ahora).length;
      // ?seco=1&boton=1: qué respuestas con botón de WhatsApp saldrían (sin nombres ni ids de personas)
      if (req.query.boton === '1') for (const b of botonesPorEnviar(dSeco, l, ahora)) (resumen.boton_simulado ||= []).push({ red: l.plataforma === 'instagram' ? 'instagram' : 'facebook', via: b.via, codigo: dSeco.codigo || null, comuna: dSeco.comuna || null, tipo: dSeco.tipo || null, operacion: dSeco.operacion || null, director: destinoDe(dSeco).quien, enlace: enlaceWa(l.plataforma, dSeco, b.via), mensaje: mensajeBoton(l.plataforma, dSeco, b.via) });
      return;
    }
    if (!prueba_ && prueba.includes(l.contacto_id)) return; // cuentas de prueba: las atiende el agente por webhook
    const deCuentaPrueba = prueba_;
    try {
      const rc = await fetch(process.env.SUPABASE_URL + '/rest/v1/meta_conversaciones' + q, { headers: SB() });
      const previa = (await rc.json())[0];
      const d = armaLead(l, previa?.datos || {}, catalogo);
      if (d.telefono) resumen.con_telefono++;
      const filas = l.mensajes.map(m => ({ cliente: 'cym', plataforma: l.plataforma, cuenta_id: l.plataforma === 'instagram' ? process.env.META_IG_ID : process.env.META_PAGE_ID, contacto_id: l.contacto_id, direccion: m.saliente ? 'saliente' : 'entrante', enviado_en: new Date(m.fecha).toISOString(), mid: m.mid, texto: (m.comentario ? '[comentario] ' : '') + (m.texto || ''), codigo: m.saliente ? null : buscaCodigo(m.texto, catalogo), raw: {} }));
      const rm = await fetch(process.env.SUPABASE_URL + '/rest/v1/meta_mensajes?on_conflict=mid', { method: 'POST', headers: { ...SB(), Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(filas) });
      const nuevasFilas = rm.ok ? await rm.json() : [];
      if (rm.ok) resumen.guardados += nuevasFilas.length; else errores.push('guardar mensajes ' + rm.status);
      const aviso = decideAviso(d);
      const estado = d.telefono ? 'completo' : (previa?.estado === 'humano' ? 'humano' : 'abierto');
      if (aviso) {
        await avisaLead({ estado, datos: d }, l.plataforma, deCuentaPrueba);
        resumen.avisos++;
        d.avisado = true;
        d.avisado_tel = true;
      }
      // 16 nov 2026 (Christopher: "SACALA"): sin respuestas automáticas en el orgánico. Solo vuelve con META_INSISTE=1
      const insiste = process.env.META_INSISTE === '1' && !prueba_ && l.plataforma === 'messenger' && estado !== 'humano' ? decideInsistencia(d, l.mensajes, ahora) : null;
      if (insiste) {
        try { await enviaChat(l.contacto_id, insiste); d.insistencias = (d.insistencias || 0) + 1; d.insiste_en = ahora; resumen.insistencias = (resumen.insistencias || 0) + 1; }
        catch (e) { d.insiste_fallos = (d.insiste_fallos || 0) + 1; errores.push(e.message); }
      }
      if (process.env.META_CONTESTA_COMENTARIOS === '1' && !prueba_ && estado !== 'humano') for (const m of comentariosPorContestar(d, l.mensajes, ahora)) {
        if (contestados >= MAX_RESPUESTAS || d.contesta_fallos >= 3) break;
        try { await contestaComentario(l.plataforma, m.id, RESPUESTA_COMENTARIO(d.codigo)); d.contestados = [...(d.contestados || []), m.id]; contestados++; resumen.contestados = contestados; }
        catch (e) { d.contesta_fallos = (d.contesta_fallos || 0) + 1; errores.push(e.message); }
      }
      // 15-12-2026: botón de WhatsApp en la respuesta (env META_BOTON_WA; ver api/_boton-wa.js). Lo ya enviado queda en d.boton_wa.
      const accion = !prueba_ ? botonPara(l.contacto_id) : null;
      if (accion) for (const b of botonesPorEnviar(d, l, ahora)) {
        if ((resumen.botones || 0) + (resumen.botones_simulados || 0) >= MAX_BOTONES || (d.boton_fallos || 0) >= 3) break;
        if (accion === 'simular') { resumen.botones_simulados = (resumen.botones_simulados || 0) + 1; continue; }
        try {
          const r = await enviaBoton(l.plataforma === 'instagram' ? 'instagram' : 'facebook', d, b);
          if (b.comentario) d.boton_wa = [...(d.boton_wa || []), b.comentario]; else d.boton_wa_dm_en = ahora;
          resumen.botones = (resumen.botones || 0) + 1; resumen.boton_forma = r.forma;
        } catch (e) { d.boton_fallos = (d.boton_fallos || 0) + 1; errores.push(e.message); }
      }
      const rg = await fetch(process.env.SUPABASE_URL + '/rest/v1/meta_conversaciones?on_conflict=cliente,plataforma,contacto_id', { method: 'POST', headers: { ...SB(), Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ cliente: 'cym', plataforma: l.plataforma, contacto_id: l.contacto_id, nodo: 'sondeo', estado, intentos: 0, datos: d, ultimo_bot: previa?.ultimo_bot ?? null, actualizado_en: new Date().toISOString() }) });
      if (!rg.ok) errores.push('guardar lead ' + rg.status);
      if (prueba_) {
        const rl = await fetch(process.env.SUPABASE_URL + '/rest/v1/meta_conversaciones' + q, { headers: SB() });
        const g = (await rl.json())[0]?.datos || {};
        resumen.prueba = { lead_guardado: !!g.telefono, director: g.director, comuna: g.comuna || null, tema: g.tema, plataforma: l.plataforma, avisado: !!g.avisado_tel };
        const mes = new Date(primer).toISOString().slice(0, 7);
        const panel = await (await fetch(`https://${req.headers.host}/api/mensajes?mes=${mes}&k=${encodeURIComponent(process.env.CYM_PANEL_DATOS || '')}`)).json().catch(() => ({}));
        const fila = (panel.conversaciones || []).find(c => c.contacto === l.contacto_id);
        resumen.prueba.en_panel = !!fila?.telefono;
        if (nuevasFilas.length) await fetch(process.env.SUPABASE_URL + '/rest/v1/meta_mensajes?mid=in.(' + nuevasFilas.map(f => '"' + f.mid + '"').join(',') + ')', { method: 'DELETE', headers: SB() });
        if (!previa) await fetch(process.env.SUPABASE_URL + '/rest/v1/meta_conversaciones' + q, { method: 'DELETE', headers: SB() });
      }
    } catch (e) { errores.push('lead: ' + e.message); }
  });
  console.log('sondeo', JSON.stringify(resumen));
  res.status(200).json(resumen);
}
