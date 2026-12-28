// Datos de la semana leídos del panel; falla si algo no cuadra.
const fs=require('fs'),R=__dirname+'/../../',J=f=>JSON.parse(fs.readFileSync(R+f,'utf8'))
const D=J('data/seguimiento-2026-12.json'),M=D.mes_anterior_mismos_dias,O=D.organico,F=J('scripts/seguimiento/raw/organico-detalle-2026-12.json').filas
const plan=J('data/plan-google-ia.json').frentes.flatMap(f=>f.tareas||[]),seo=J('data/seo-geo.json').palabras,idx=J('ppt-semanal/28dic2026/indexacion.json')
const ent=(a,b)=>F.filter(x=>x.fecha>=a&&x.fecha<=b).length,must=(c,m)=>{if(!c)throw new Error('NO CUADRA: '+m)}
const pct=(a,b)=>Math.round((a/b-1)*100)
const cym=plan.filter(t=>t.estado!=='terminado'&&/Ale|Ejecutivas|Javier/.test(t.quien||'')&&!/M&P|Ofinet|Claude/.test(t.quien))
must(F.length===O.total,'detalle orgánico');must(D.por_comuna.reduce((s,c)=>s+c.leads,0)===D.kpi.leads,'contactos por comuna')
must(D.kpi.gasto+D.kpi.directores.gasto+D.kpi.gasto_otros===D.kpi.gasto_total,'inversión');must(D.kpi.cuenta.pilotos===1,'piloto')
const top=O.top_codigos;must(top[0].codigo==='5988'&&top[1].codigo==='6109'&&top[2].codigo==='6243','códigos más consultados')
must(F.filter(x=>x.codigo==='6243').every(x=>x.fecha>='2026-12-21'),'6243 en la última semana')
const N={'Casa':'casas','Depto':'departamentos','Otros (arriendo)':'de arriendo','Sin dato':'sin código o con código sin ficha'},tp=O.por_tipo.map(t=>t.total+' '+N[t.tipo])
const FN=J('scripts/seguimiento/raw/organico-detalle-2026-11.json').filas.filter(x=>x.fecha<='2026-11-27');must(FN.length===O.mes_anterior_mismos_dias.total,'detalle noviembre')
const dos=L=>{const c={};for(const x of L)if(x.codigo)c[x.codigo]=(c[x.codigo]||0)+1;const t=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,2);return {t,n:t[0][1]+t[1][1],resto:L.length-t[0][1]-t[1][1]}}
const dn=dos(FN),dd=dos(F);must(dn.t[0][0]==='6160'&&dn.t[1][0]==='6045','virales de noviembre')
const ej=J('ppt-semanal/28dic2026/ejecutivos.json');must(ej.total===D.directores_por_comuna.find(c=>c.comuna==='La Dehesa').leads,'postulantes La Dehesa')
const sem7=(a,b)=>{const r=D.serie_diaria.filter(x=>x.fecha>=a&&x.fecha<=b),g=r.reduce((s,x)=>s+x.gasto,0),l=r.reduce((s,x)=>s+x.leads,0);must(r.length===7,'semana');return {g,l,c:Math.round(g/l)}}
const conT=(a,b)=>F.filter(x=>x.fecha>=a&&x.fecha<=b&&x.estado==='Con contacto').length
module.exports={w1:sem7('2026-12-14','2026-12-20'),w2:sem7('2026-12-21','2026-12-27'),t1:conT('2026-12-14','2026-12-20'),t2:conT('2026-12-21','2026-12-27'),ej,dn,dd,upLeads:pct(D.kpi.leads,M.kpi.leads),upGasto:pct(D.kpi.gasto,M.kpi.gasto),sem:ent('2026-12-21','2026-12-27'),semAnt:ent('2026-12-14','2026-12-20'),top,
tipos:tp.slice(0,-1).join(', ')+' y '+tp.at(-1),hechas:plan.filter(t=>t.estado==='terminado').length,cym:new Set(cym.map(t=>/directoriocorredores/.test(t.tarea||t.nombre||'')?'directoriocorredores':(t.tarea||t.nombre))).size,
idx:idx.indexadas,sitemap:idx.sitemap,props:idx.propiedades,gsc:{clicNov:15,imprNov:793,clicDic:56,imprDic:3681},
v:p=>{const x=seo.find(s=>s.palabra===p);must(x,'palabra '+p);return x.busquedas}}
