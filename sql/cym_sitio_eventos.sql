-- Medición propia de cympropiedadeschile.cl (15-12-2026). Sin datos personales: ni IP, ni user agent, ni teléfonos de visitantes.
-- sesion = id aleatorio del navegador (sessionStorage), solo para contar visitas únicas. Solo service role.
create table if not exists public.cym_sitio_eventos (
  id bigint generated always as identity primary key,
  creado_en timestamptz not null default now(),
  tipo text not null check (tipo in ('vista','whatsapp','formulario','llamada')),
  sesion text,
  ruta text,
  fuente text,          -- ia | google | meta | buscadores | directo | otros
  fuente_detalle text,  -- chatgpt, perplexity, google organico, google ads, instagram, ...
  utm_source text, utm_medium text, utm_campaign text,
  origen text,          -- botón o formulario que disparó el evento
  zona text, destino text, codigo text,
  canal text default 'web',       -- web | organico_ig | organico_fb (botón de las respuestas de IG y FB)
  tipo_propiedad text, operacion text,
  movil boolean,
  prueba boolean not null default false
);
create index if not exists cym_sitio_eventos_fecha on public.cym_sitio_eventos (creado_en);
alter table public.cym_sitio_eventos enable row level security;

-- Resumen para el panel: por día, por fuente, por destino WhatsApp y por página.
create or replace function public.cym_sitio_resumen(desde date, hasta date, con_pruebas boolean default false)
returns jsonb language sql stable security definer set search_path = public as $$
with e as (
  select (creado_en at time zone 'America/Santiago')::date as dia, * from cym_sitio_eventos
  where creado_en >= (desde::timestamp at time zone 'America/Santiago')
    and creado_en <  ((hasta + 1)::timestamp at time zone 'America/Santiago')
    and (con_pruebas or not prueba)
)
select jsonb_build_object(
  'totales', (select jsonb_build_object(
      'vistas', count(*) filter (where tipo='vista'),
      'visitas', count(distinct sesion) filter (where tipo='vista'),
      'visitas_ia', count(distinct sesion) filter (where tipo='vista' and fuente='ia'),
      'whatsapp', count(*) filter (where tipo='whatsapp' and coalesce(canal,'web')='web'),
      'whatsapp_organico', count(*) filter (where tipo='whatsapp' and canal like 'organico%'),
      'formulario', count(*) filter (where tipo='formulario'),
      'llamada', count(*) filter (where tipo='llamada'),
      'sesiones_contacto', count(distinct sesion) filter (where coalesce(canal,'web')='web' and tipo in ('whatsapp','formulario','llamada'))) from e),
  'por_dia', coalesce((select jsonb_agg(x order by x->>'dia') from (select jsonb_build_object('dia', dia,
      'vistas', count(*) filter (where tipo='vista'),
      'visitas', count(distinct sesion) filter (where tipo='vista'),
      'visitas_ia', count(distinct sesion) filter (where tipo='vista' and fuente='ia'),
      'whatsapp', count(*) filter (where tipo='whatsapp' and coalesce(canal,'web')='web'),
      'whatsapp_organico', count(*) filter (where tipo='whatsapp' and canal like 'organico%'),
      'formulario', count(*) filter (where tipo='formulario'),
      'llamada', count(*) filter (where tipo='llamada')) x from e group by dia) d), '[]'),
  'por_fuente', coalesce((select jsonb_agg(x order by (x->>'visitas')::int desc) from (select jsonb_build_object('fuente', fuente, 'detalle', fuente_detalle,
      'visitas', count(distinct sesion) filter (where tipo='vista'),
      'vistas', count(*) filter (where tipo='vista'),
      'whatsapp', count(*) filter (where tipo='whatsapp' and coalesce(canal,'web')='web'),
      'formulario', count(*) filter (where tipo='formulario'),
      'sesiones_contacto', count(distinct sesion) filter (where coalesce(canal,'web')='web' and tipo in ('whatsapp','formulario','llamada'))) x
      from e where coalesce(canal,'web')='web' group by fuente, fuente_detalle) f), '[]'),
  'por_destino', coalesce((select jsonb_agg(x order by (x->>'clics')::int desc) from (select jsonb_build_object('canal', coalesce(canal,'web'), 'destino', coalesce(destino,'Central'), 'zona', zona, 'tipo', tipo_propiedad, 'operacion', operacion, 'clics', count(*)) x
      from e where tipo='whatsapp' group by canal, destino, zona, tipo_propiedad, operacion) w), '[]'),
  'por_pagina', coalesce((select jsonb_agg(x order by (x->>'vistas')::int desc) from (select jsonb_build_object('ruta', ruta,
      'vistas', count(*) filter (where tipo='vista'),
      'visitas_ia', count(distinct sesion) filter (where tipo='vista' and fuente='ia'),
      'whatsapp', count(*) filter (where tipo='whatsapp' and coalesce(canal,'web')='web'),
      'formulario', count(*) filter (where tipo='formulario')) x
      from e where coalesce(canal,'web')='web' group by ruta order by count(*) filter (where tipo='vista') desc limit 40) p), '[]'),
  'por_origen', coalesce((select jsonb_agg(x order by (x->>'n')::int desc) from (select jsonb_build_object('tipo', tipo, 'canal', coalesce(canal,'web'), 'origen', origen, 'n', count(*)) x
      from e where tipo <> 'vista' group by tipo, canal, origen) o), '[]'),
  'actualizado', now()
);
$$;
revoke all on function public.cym_sitio_resumen(date, date, boolean) from public, anon, authenticated;
