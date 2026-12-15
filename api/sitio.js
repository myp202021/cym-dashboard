// Medición propia de cympropiedadeschile.cl (15-12-2026): visitas por fuente (Google, Meta, directo, asistentes de IA),
// clics en WhatsApp por director, formularios y llamadas, y clics del botón de WhatsApp de las respuestas de IG y FB.
// Lee la función cym_sitio_resumen de Supabase M&P. Solo cifras agregadas, sin datos personales (el panel es abierto).
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300'); res.setHeader('X-Robots-Tag', 'noindex');
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
  const fecha = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null;
  let desde = fecha(req.query.desde), hasta = fecha(req.query.hasta);
  if (/^\d{4}-\d{2}$/.test(req.query.mes || '')) {
    desde = req.query.mes + '-01';
    const fin = new Date(Date.UTC(+req.query.mes.slice(0, 4), +req.query.mes.slice(5, 7), 0)).toISOString().slice(0, 10);
    hasta = fin < hoy ? fin : hoy;
  }
  desde ||= hoy.slice(0, 8) + '01'; hasta ||= hoy;
  const r = await fetch(process.env.SUPABASE_URL + '/rest/v1/rpc/cym_sitio_resumen', {
    method: 'POST',
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ desde, hasta, con_pruebas: req.query.pruebas === '1' }),
  });
  if (!r.ok) return res.status(502).json({ error: 'No se pudo leer la medición' });
  res.status(200).json({ desde, hasta, pruebas: req.query.pruebas === '1', ...(await r.json()) });
}
