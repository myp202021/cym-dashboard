// Panel privado: solo abre con el pase firmado que entrega www.mulleryperez.cl/cym a quien entró con usuario y clave
// (válido 12 h; lo verifica mulleryperez.cl en /api/paneles/verificar). Sin pase: la página va al login y los datos dan 401.
const SLUG = 'cym'
const LOGIN = 'https://www.mulleryperez.cl/' + SLUG
const LIBRES = [
  /^\/api\/(meta-webhook|twilio-webhook|lead-organico|importar-bandeja)(\/|\?|$)/,
  /^\/api\/mensajes\?(.*&)?k=/,
  /^\/(contacto|demo)(\.html)?(\?|$)/,
  /^\/demo-whatsapp\.html(\?|$)/,
  /\.(css|png|jpe?g|svg|webp|gif|ico|woff2?|ttf|mp4|webm)(\?|$)/i,
  /^\/robots\.txt(\?|$)/,
]
const vistos = new Map()

async function valido(t) {
  const exp = Number(String(t).split('.')[0])
  if (!exp || exp * 1000 < Date.now()) return false
  if (vistos.get(t) === exp) return true
  try {
    const r = await fetch('https://www.mulleryperez.cl/api/paneles/verificar?c=' + SLUG + '&t=' + encodeURIComponent(t), { cache: 'no-store' })
    if (!r.ok) return false
    if (vistos.size > 1000) vistos.clear()
    vistos.set(t, exp)
    return true
  } catch (e) { return false }
}

export default async function middleware(req) {
  const u = new URL(req.url)
  if (LIBRES.some((r) => r.test(u.pathname + u.search))) return
  const t = u.searchParams.get('acceso') || req.headers.get('x-panel-acceso') || ''
  if (t && (await valido(t))) return
  const pagina = req.method === 'GET' && (req.headers.get('accept') || '').includes('text/html')
  if (pagina) return Response.redirect(LOGIN, 302)
  return new Response('Acceso no autorizado', { status: 401, headers: { 'Cache-Control': 'no-store' } })
}
