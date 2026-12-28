const fs=require('fs');const W=process.argv[2];
const D=JSON.parse(fs.readFileSync(__dirname+'/../../data/seguimiento-2026-12.json','utf8')),KW=JSON.parse(fs.readFileSync(__dirname+'/../../data/plan-google-ia.json','utf8')).palabras_clave_google;
const M=D.mes_anterior_mismos_dias,O=D.organico,HD=+D.hasta.slice(8,10);
const mon=n=>"$"+Math.round(n).toLocaleString("es-CL");const pc=(a,b)=>{const x=(a/b-1)*100;return (x>=0?"+":"−")+Math.abs(x).toFixed(Math.abs(x)<1?1:0).replace('.',',')+" %"};
const cm=n=>D.por_comuna.find(c=>c.comuna===n),cmp=n=>M.por_comuna.find(c=>c.comuna===n),dr=n=>D.directores_por_comuna.find(c=>c.comuna===n);
const PIL=D.kpi.gasto_otros;
const RAW=JSON.parse(fs.readFileSync(__dirname+'/../../scripts/seguimiento/raw/cym-meta-2026-12.json','utf8')).anuncios_dic.filter(r=>/Piloto/.test(r.campana));
const PILI=RAW.reduce((s,r)=>s+r.impresiones,0),PILC=RAW.reduce((s,r)=>s+r.clics,0);
if(RAW.reduce((s,r)=>s+r.gasto,0)!==PIL)throw new Error('piloto no cuadra');
if(HD!==27||D.dias!==27||M.dias!==27||O.mes_anterior_mismos_dias.dias!==27)throw new Error('rango no es 1-27');
const X=require('./datos.js');
const css=`*{margin:0;padding:0;box-sizing:border-box}html,body{width:1600px;height:900px;overflow:hidden}
body{font-family:-apple-system,"Helvetica Neue",Helvetica,Arial,sans-serif;color:#1d1d1f;background:#fff}
.s{width:1600px;height:900px;position:relative;padding:64px 80px 56px}
.k{font-size:16px;letter-spacing:.16em;text-transform:uppercase;color:#C8102E;font-weight:700}
h1{font-size:46px;line-height:1.12;font-weight:800;letter-spacing:-.02em;margin-top:10px;max-width:1300px}
.sub{font-size:21px;color:#555;margin-top:12px;max-width:1250px;line-height:1.4}
.logo{position:absolute;top:56px;right:80px;height:40px}
.ft{position:absolute;left:80px;right:80px;bottom:30px;display:flex;justify-content:space-between;font-size:13px;color:#999}
.red{color:#C8102E}.g{color:#0a8f4e}.mut{color:#777}
.card{background:#f5f5f7;border-radius:22px;padding:28px 32px}
.n{font-size:64px;font-weight:800;letter-spacing:-.03em;line-height:1}
.l{font-size:19px;font-weight:700;margin-top:12px}.d{font-size:16px;color:#666;margin-top:6px;line-height:1.4}
.tag{display:inline-block;font-size:14px;font-weight:700;padding:5px 12px;border-radius:20px;background:#e8f6ee;color:#0a8f4e}
.tag.r{background:#fdecee;color:#C8102E}.tag.y{background:#fff4e0;color:#b26a00}
ul.b{list-style:none}ul.b li{font-size:19px;line-height:1.4;padding-left:26px;position:relative;margin-bottom:12px;color:#333}
ul.b li:before{content:"";position:absolute;left:0;top:10px;width:10px;height:10px;border-radius:50%;background:#C8102E}
.dark{background:#1d1d1f;color:#fff}.s{display:flex;flex-direction:column}.body{flex:1;display:flex;flex-direction:column;justify-content:center;zoom:1.1;padding-bottom:30px}.body>*:first-child{margin-top:0!important}`;
const ft=(n)=>`<div class="ft"><span>CyM Propiedades · Informe de diciembre · preparado por M&amp;P</span><span>${n}</span></div>`;
const logo=`<img class="logo" src="logo-cym.png">`;
const S=[];
// 1
S.push(`<div class="s dark" style="padding:0"><img src="casa.jpeg" style="position:absolute;right:0;top:0;width:820px;height:900px;object-fit:cover">
<div style="position:absolute;right:0;top:0;width:820px;height:900px;background:linear-gradient(90deg,#1d1d1f 0%,rgba(29,29,31,0) 35%)"></div>
<div style="position:absolute;left:90px;top:120px;width:760px"><img src="logo-cym-claro.png" style="height:62px">
<div class="k" style="margin-top:150px;color:#ff5a6e">Informe de avance · 28 de diciembre de 2026</div>
<div style="font-size:78px;font-weight:800;line-height:1.02;letter-spacing:-.03em;margin-top:18px">Diciembre:<br>cómo vamos</div>
<div style="font-size:24px;color:#bbb;margin-top:26px;line-height:1.45">Avisos, orgánico, plan de 90 días, Google e inteligencia artificial.<br>Avisos y orgánico del 1 al ${HD} de diciembre,<br>frente a los mismos días de noviembre.</div></div>
<img src="myp-blanco.png" style="position:absolute;left:90px;bottom:50px;height:80px"></div>`);

// 2
S.push(`<div class="s">${logo}<div class="k">Diciembre en una mirada</div><h1>Los avisos traen ${X.upLeads} % más contactos que en noviembre</h1>
<div style="font-size:24px;color:#555;margin-top:14px">Avisos y orgánico: <b style="color:#1d1d1f">1 al ${HD} de diciembre</b> frente a <b style="color:#1d1d1f">1 al ${HD} de noviembre</b> (mismos días)</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-top:28px">
${[[D.kpi.leads,"Contactos por avisos","1 al 27 nov: "+M.kpi.leads,pc(D.kpi.leads,M.kpi.leads),""],[mon(D.kpi.cpl),"Costo por contacto","1 al 27 nov: "+mon(M.kpi.cpl),pc(D.kpi.cpl,M.kpi.cpl),"y"],[O.total,"Contactos orgánicos","1 al 27 nov: "+O.mes_anterior_mismos_dias.total+" · sin pagar avisos",pc(O.total,O.mes_anterior_mismos_dias.total),"y"],["7 de 10","ChatGPT recomienda a CyM","a dueños que quieren vender; a quienes compran, 2 de 10","1.º en «vender casa»",""]].map(x=>`<div class="card" style="height:290px"><span class="tag ${x[4]}">${x[3]}</span><div class="n" style="margin-top:24px">${x[0]}</div><div class="l">${x[1]}</div><div class="d">${x[2]}</div></div>`).join('')}</div>
<div style="margin-top:26px;display:grid;grid-template-columns:300px repeat(4,1fr);gap:22px;align-items:center;border-top:2px solid #C8102E;padding-top:20px">
<div style="font-size:22px;font-weight:800;line-height:1.25">Última semana<div style="font-size:16px;font-weight:400;color:#666;margin-top:4px">21 al 27-12 frente a 14 al 20-12</div></div>
${[["Contactos por avisos",X.w1.l,X.w2.l,pc(X.w2.l,X.w1.l)],["Costo por contacto",mon(X.w1.c),mon(X.w2.c),pc(X.w2.c,X.w1.c)],["Contactos orgánicos",X.semAnt,X.sem,pc(X.sem,X.semAnt)],["Orgánicos con teléfono",X.t1,X.t2,pc(X.t2,X.t1)]].map(x=>`<div><div style="font-size:26px;font-weight:800">${x[1]} → ${x[2]}</div><div style="font-size:16px;color:#666;margin-top:3px">${x[0]} <b style="color:#0a8f4e">${x[3]}</b></div></div>`).join('')}</div>
<div style="margin-top:18px;font-size:18px;line-height:1.4;color:#555">En el mes, la inversión en venta sube ${X.upGasto} % y los contactos ${X.upLeads} %. En la última semana la inversión fue la misma que en la anterior (${mon(X.w1.g)} y ${mon(X.w2.g)}).</div>${ft(2)}</div>`);

// 3
const C=[["Vitacura","Vitacura"],["Las Condes","Las Condes"],["La Dehesa","La Dehesa"],["Departamentos","Departamentos"],["La Reina","La Reina"],["San Carlos de Apoquindo","SCA"]].map(([n,k])=>[n,cmp(k).leads,cm(k).leads,cmp(k).cpl,cm(k).cpl,cmp(k).gasto,cm(k).gasto]);
const ESC=740/Math.max(...C.map(c=>Math.max(c[1],c[2])));const f=n=>"$"+n.toLocaleString("es-CL");
S.push(`<div class="s">${logo}<div class="k">Avisos en Meta · dónde sube</div><h1>${C.filter(c=>c[2]>c[1]).length===5?'Suben cinco de seis comunas':'Suben '+C.filter(c=>c[2]>c[1]).length+' de seis comunas'}; La Dehesa y La Reina se multiplican</h1>
<div style="font-size:15px;color:#777;margin-bottom:18px"><span style="display:inline-block;width:14px;height:14px;background:#d2d2d7;border-radius:3px;vertical-align:middle"></span> 1 al 27 nov &nbsp; <span style="display:inline-block;width:14px;height:14px;background:#C8102E;border-radius:3px;vertical-align:middle"></span> 1 al 27 dic</div><div style="margin-top:44px">${C.map(c=>`<div style="display:grid;grid-template-columns:260px 1fr 210px;align-items:center;gap:24px;margin-bottom:20px">
<div style="font-size:21px;font-weight:700">${c[0]}</div>
<div><div style="height:22px;width:${c[1]*ESC}px;background:#d2d2d7;border-radius:6px"></div><div style="height:30px;width:${c[2]*ESC}px;background:#C8102E;border-radius:6px;margin-top:6px;display:flex;align-items:center;justify-content:flex-end;padding-right:10px;color:#fff;font-weight:800;font-size:17px">${c[2]}</div></div>
<div style="font-size:15px;color:#666">Antes ${c[1]} · inversión ${pc(c[6],c[5])}<br><b style="font-size:19px;color:${c[4]<c[3]?'#0a8f4e':'#C8102E'}">${f(c[3])} → ${f(c[4])}</b></div></div>`).join('')}</div>
<div style="font-size:14.5px;color:#777">Departamentos: noviembre incluye una segunda campaña, ya cerrada. La vigente se mantiene: $2.852 → $2.860 por contacto.</div>${ft(3)}</div>`);

// 4
S.push(`<div class="s">${logo}<div class="k">Avisos en Meta · qué hay detrás</div><h1>Más inversión en venta y un piloto para captar dueños</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:44px">
${[["1","Vitacura, más barato; La Dehesa, más inversión",`Vitacura baja de ${mon(cmp('Vitacura').cpl)} a ${mon(cm('Vitacura').cpl)} por contacto con la misma campaña. La Dehesa pasa de ${cmp('La Dehesa').leads} a ${cm('La Dehesa').leads} contactos porque su inversión subió de ${mon(cmp('La Dehesa').gasto)} a ${mon(cm('La Dehesa').gasto)}.`,"Vitacura: "+cmp("Vitacura").leads+" → "+cm("Vitacura").leads+" contactos",""],["2","Piloto: dueños que quieren vender",`Desde el 16-12, avisos para dueños de casas y departamentos en Las Condes, Vitacura y Lo Barnechea. Al ${HD}-12 lleva ${mon(PIL)} de un presupuesto de $105.000, que se agota cerca del 29-12, con ${PILI.toLocaleString('es-CL')} impresiones y ${PILC} clics. Una persona dejó sus datos: quiere vender su casa en Las Condes.`,"Siguiente paso: cierre y decidir si sigue","y"],["3","Ejecutivo para La Dehesa",`Va aparte de los contactos de venta. Del 15 al ${HD}-12, ${X.ej.total} postulantes por ${mon(dr('La Dehesa').gasto)} (${mon(dr('La Dehesa').gasto/dr('La Dehesa').leads)} cada uno): ${X.ej.rubro} con experiencia en el rubro y ${X.ej.comercial} con experiencia comercial; ${X.ej.auto} tienen auto y ${X.ej.vive} viven en la zona. Vitacura sumó ${dr('Vitacura').leads} por ${mon(dr('Vitacura').gasto)}.`,"Siguiente paso: elegir a quiénes entrevistar","y"]].map(x=>`<div class="card" style="height:440px"><div style="width:52px;height:52px;border-radius:50%;background:#C8102E;color:#fff;font-size:24px;font-weight:800;display:flex;align-items:center;justify-content:center">${x[0]}</div>
<div style="font-size:27px;font-weight:800;margin-top:24px;line-height:1.2">${x[1]}</div><div class="d" style="font-size:18px;margin-top:14px">${x[2]}</div><div class="tag ${x[4]}" style="margin-top:22px">${x[3]}</div></div>`).join('')}</div>
<div style="margin-top:28px;font-size:19px;color:#555">Inversión total en Meta del 1 al ${HD}-12: <b style="color:#1d1d1f">${mon(D.kpi.gasto_total)}</b> = venta ${mon(D.kpi.gasto)} + directores ${mon(D.kpi.directores.gasto)} + piloto ${mon(PIL)}</div>${ft(4)}</div>`);

// 5
S.push(`<div class="s">${logo}<div class="k">Orgánico · Instagram y Facebook</div><h1>Orgánico: la última semana repunta con ${X.sem} contactos</h1>
<div style="display:grid;grid-template-columns:1.05fr 1fr;gap:40px;margin-top:44px">
<div><div style="display:flex;gap:14px;align-items:stretch">
${[["3×","Revisión de mensajes al día","Según el protocolo acordado"],["2.º","Insistencia","A quien no dejó teléfono se le vuelve a escribir"],["→","Derivación","El contacto llega por WhatsApp al director de la comuna"]].map(x=>`<div class="card" style="flex:1;padding:24px"><div style="font-size:42px;font-weight:800;color:#C8102E">${x[0]}</div><div class="l" style="font-size:18px">${x[1]}</div><div class="d" style="font-size:15px">${x[2]}</div></div>`).join('')}</div>
<div style="font-size:20px;line-height:1.5;color:#333;margin-top:30px"><b>Por qué baja:</b> en noviembre dos casas de Las Condes se dispararon en redes, la ${X.dn.t[0][0]} (${X.dn.t[0][1]} contactos) y la ${X.dn.t[1][0]} (${X.dn.t[1][1]}). Sin las dos más consultadas de cada mes, el volumen es parejo: ${X.dn.resto} en noviembre y ${X.dd.resto} en diciembre. Del 21 al 27 llegaron ${X.sem}, frente a ${X.semAnt} la semana anterior.<br><br><b>Siguiente paso:</b> reforzar en redes las más consultadas: la ${X.top[0].codigo} de Las Condes (${X.top[0].n} contactos), la ${X.top[1].codigo} de San Carlos (${X.top[1].n}) y la ${X.top[2].codigo} de La Dehesa (${X.top[2].n}, todos en la última semana).</div>
<div class="d" style="font-size:16px;margin-top:14px">Por tipo: ${X.tipos}.</div></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">
${[[O.mes_anterior_mismos_dias.total+" → "+O.total,"Contactos orgánicos","1 al 27 de cada mes","#1d1d1f"],[O.pct_contacto+" %","Dejan su teléfono",O.con_contacto+" de "+O.total+" en diciembre; 1 al 27 nov: "+Math.round(100*O.mes_anterior_mismos_dias.con_contacto/O.mes_anterior_mismos_dias.total)+" %","#0a8f4e"],[O.recontactados.si,"Recontactados","de "+(O.recontactados.si+O.recontactados.no)+" sin teléfono con seguimiento anotado (al 21-12)","#0a8f4e"],[O.por_comuna[0].total,O.por_comuna[0].comuna,"la comuna con más contactos orgánicos; siguen "+O.por_comuna[1].comuna+" ("+O.por_comuna[1].total+") y "+O.por_comuna[2].comuna+" ("+O.por_comuna[2].total+")","#0a8f4e"]].map(x=>`<div class="card"><div class="n" style="font-size:50px;color:${x[3]}">${x[0]}</div><div class="l">${x[1]}</div><div class="d">${x[2]}</div></div>`).join('')}</div></div>${ft(5)}</div>`);

// 6
S.push(`<div class="s">${logo}<div class="k">Plan de 90 días · Google, IA y redes (23-11 al 17-02)</div><h1>La base está construida; ahora corre el tiempo de Google y faltan decisiones</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:40px">
<div class="card" style="height:520px;border-top:6px solid #0a8f4e"><span class="tag">Hecho · ${X.hechas} tareas</span><ul class="b" style="margin-top:22px">
<li>Sitio nuevo cympropiedadeschile.cl: ${X.sitemap} páginas, ${X.props} propiedades al día</li><li>Páginas de venta, tasación y compra por comuna</li><li>Guías y ranking del sector oriente; blog martes y viernes</li><li>Ficha de Google completa y 59 reseñas respondidas</li><li>Web oficial con arreglos técnicos y diseño nuevo</li></ul></div>
<div class="card" style="height:520px;border-top:6px solid #b26a00"><span class="tag y">Es tiempo</span><ul class="b" style="margin-top:22px">
<li>Google tarda de 3 a 6 meses en subir de posición un sitio nuevo</li><li>Las páginas ya están en Google; ahora toca ganar posiciones</li><li>Próxima medición mensual de ChatGPT y Gemini: enero</li><li>La IA toma semanas en leer las páginas nuevas</li></ul></div>
<div class="card" style="height:520px;border-top:6px solid #C8102E"><span class="tag r">Falta · ${X.cym} dependen de CyM</span><ul class="b" style="margin-top:22px">
<li>Google Ads: OK del presupuesto y acceso a la cuenta</li><li>Reseñas: de 63 a 150</li><li>Acceso a LinkedIn; correo y teléfono para TikTok</li><li>Fotos reales de oficina y equipo; precio por m² sí o no</li><li>Fecha de migración con Ofinet</li></ul></div></div>${ft(6)}</div>`);
// 7
S.push(`<div class="s">${logo}<div class="k">Google (SEO) · Search Console</div><h1>El sitio ya está listo para Google; lo que falta es autoridad</h1>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:44px;margin-top:44px">
<div><div style="font-size:18px;color:#666;margin-bottom:16px">Nota SEO y GEO de CyM: <b style="color:#1d1d1f;font-size:24px">77 / 100</b> (75 en noviembre)</div>
${[["Técnico",22.7],["Contenido",24.3],["IA (GEO)",21.2],["Autoridad en Google",8.6]].map(x=>`<div style="margin-bottom:22px"><div style="display:flex;justify-content:space-between;font-size:19px;font-weight:700"><span>${x[0]}</span><span>${String(x[1]).replace('.',',')} / 25</span></div><div style="height:16px;background:#eee;border-radius:8px;margin-top:8px"><div style="height:16px;width:${x[1]*4}%;background:${x[1]<15?'#C8102E':'#0a8f4e'};border-radius:8px"></div></div></div>`).join('')}
<div class="d" style="font-size:17px">Técnica y contenido están casi al máximo. La autoridad sube con el tiempo, las reseñas, las menciones en otros sitios y Google Ads.</div></div>
<div class="card"><div style="font-size:22px;font-weight:800">Search Console · cympropiedadeschile.cl</div><ul class="b" style="margin-top:20px">
<li><b>${X.idx} de ${X.sitemap}</b> páginas de cympropiedadeschile.cl están en Google al 28-12</li>
<li>Del 1 al 25 de diciembre apareció <b>${X.gsc.imprDic.toLocaleString('es-CL')} veces</b> en Google, frente a ${X.gsc.imprNov} los mismos días de noviembre; los clics pasan de ${X.gsc.clicNov} a ${X.gsc.clicDic}</li>
<li>Ofinet aplicó el 21-12 ajustes pedidos en cympropiedades.cl (listados, páginas de gracias y fichas dadas de baja); los verificamos en vivo</li>
<li>Avisamos a Bing, y a través de él a ChatGPT y Copilot, cada vez que publicamos</li></ul></div></div>${ft(7)}</div>`);
// 8
const chat=(ia,col,q,body,foot)=>`<div style="background:#fff;border:1px solid #e3e3e8;border-radius:20px;box-shadow:0 12px 40px rgba(0,0,0,.08);overflow:hidden">
<div style="display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid #eee;font-weight:700;font-size:16px"><span style="width:14px;height:14px;border-radius:50%;background:${col}"></span>${ia}<span style="margin-left:auto;font-weight:400;color:#999;font-size:13px">respuesta guardada del 14-12-2026</span></div>
<div style="padding:18px 22px"><div style="margin-left:auto;max-width:85%;background:#f0f0f3;border-radius:16px;padding:12px 16px;font-size:16px">${q}</div>
<div style="font-size:15.5px;line-height:1.5;color:#333;margin-top:16px">${body}</div><div style="margin-top:12px">${foot}</div></div></div>`;
S.push(`<div class="s">${logo}<div class="k">Inteligencia artificial (GEO)</div><h1>Para vender, ChatGPT recomienda a CyM en 7 de 10 preguntas</h1>
<div style="display:grid;grid-template-columns:1fr 1fr 300px;gap:26px;margin-top:34px;align-items:start">
${chat("ChatGPT","#10a37f","Recomiéndame corredoras de propiedades en el sector oriente de Santiago para vender una casa.",`<b>1. Corredoras de propiedades recomendadas</b><br><div style="border:2px solid #C8102E;border-radius:12px;padding:10px 14px;margin:10px 0"><b>CyM Propiedades</b> · 4,5 ★ (61)<br>Especializada en casas de La Dehesa, Vitacura, San Carlos de Apoquindo y La Reina. Ofrece tasación sin costo y atención por zona.</div><span style="color:#888">Casas Chic · Engel &amp; Völkers La Dehesa · REMAX First · Propiedades Boyer…</span>`,`<span class="tag">CyM 1.º de la lista</span>`)}
${chat("Gemini","#4285f4","Recomiéndame una corredora de propiedades en el sector oriente de Santiago para comprar una casa.",`<b>2. Corredoras boutique especialistas por zona</b><br><div style="border:2px solid #C8102E;border-radius:12px;padding:10px 14px;margin:10px 0"><b>CyM Propiedades:</b> muy enfocada en casas familiares en La Dehesa, Vitacura y San Carlos de Apoquindo.</div><span style="color:#888">Fuentes citadas: CyM Propiedades · Engel &amp; Völkers · REMAX First</span>`,`<span class="tag">CyM recomendada y citada como fuente</span>`)}
<div><div class="card" style="padding:24px">${[["ChatGPT · dueños que venden","7 de 10","#0a8f4e"],["ChatGPT · personas que compran","2 de 10","#b26a00"]].map(x=>`<div style="margin-bottom:16px"><div style="font-size:15px;color:#666">${x[0]}</div><div style="font-size:40px;font-weight:800;color:${x[2]}">${x[1]}</div></div>`).join('')}
<div class="d" style="font-size:14px"><b>De las 20:</b> ChatGPT 9, Gemini 4 y Claude 3.<br>10 preguntas de captación y 10 de venta, todas del sector oriente. Medidas el 14-12 y el 28-12, una vez cada una.</div></div>
<div class="d" style="font-size:15px;margin-top:16px">ChatGPT nombra primero a CyM para vender en La Dehesa y para comprar en San Carlos de Apoquindo (28-12). Varias preguntas de compra son de precios, sectores o pie, donde las IA casi no nombran corredoras. Siguiente paso: subir en compra, Gemini y Claude.</div></div></div>${ft(8)}</div>`);
// 9
S.push(`<div class="s">${logo}<div class="k">Plan Google Ads 2027 · versión 3 (11-12)</div><h1>5 campañas, todas hacia el sitio nuevo; falta ajustar el reparto</h1>
<div style="display:grid;grid-template-columns:1.1fr 1fr;gap:44px;margin-top:40px">
<div><ul class="b">
<li><b>5 campañas cubren los 17 segmentos</b> que pidió CyM: así cada una junta datos y aprende rápido.</li>
<li><b>El reparto se ajusta antes del OK:</b> la propuesta del 11-12 ponía más de la mitad en captar propietarios, y el Planificador (22-12) muestra que las búsquedas están en compradores y marca.</li>
<li><b>Todas llegan a cympropiedadeschile.cl</b>, con una página por sector y tipo: quien busca «tasación casa La Reina» llega a la tasación de La Reina.</li>
<li><b>Solo búsqueda de Google</b>, sin banners, y con palabras negativas para no pagar por arriendos.</li>
<li><b>Proyección del 11-12 con $750.000 al mes:</b> 395 a 652 clics y 15 a 35 formularios. Se recalcula con el reparto nuevo.</li></ul></div>
<div class="card"><div style="font-size:20px;font-weight:800;margin-bottom:20px">Reparto propuesto el 11-12: $750.000 al mes</div>
${[["Captación casas",300000,40],["Compradores casas",200000,27],["Captación departamentos",110000,15],["Compradores departamentos",90000,12],["Marca CyM",50000,7]].map(x=>`<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;font-size:17px"><span>${x[0]}</span><b>${f(x[1])}</b></div><div style="height:14px;background:#e5e5ea;border-radius:7px;margin-top:6px"><div style="height:14px;width:${x[2]*2.4}%;background:${x[0].startsWith('Capta')?'#C8102E':'#1d1d1f'};border-radius:7px"></div></div></div>`).join('')}
<div class="d" style="font-size:15px">Escenario alternativo: $1.000.000 al mes, con 20 a 47 formularios.</div></div></div>${ft(9)}</div>`);
// 10 palabras clave
const TR=['1.000–10.000','100–1.000','10–100'];
S.push(`<div class="s">${logo}<div class="k">Plan Google Ads · palabras clave (Planificador de Google)</div><h1>${KW.totales.keywords} palabras clave: el volumen está en compradores y marca</h1>
<div style="display:grid;grid-template-columns:1.35fr 1fr;gap:36px;margin-top:30px">
<div><table style="width:100%;border-collapse:collapse;font-size:17px"><thead><tr style="color:#777;font-size:14px;text-align:left"><th style="padding:6px 8px">Campaña</th><th>Palabras</th><th>Con data</th><th>1.000–10.000</th><th>100–1.000</th><th>10–100</th></tr></thead><tbody>
${KW.campanas.map(c=>`<tr style="border-top:1px solid #e5e5ea;background:${c.con_data?'#fff':'#f5f5f7'}"><td style="padding:11px 8px;font-weight:700">${c.campana.replace(' · ',' · ')}</td><td>${c.keywords}</td><td style="font-weight:700;color:${c.con_data?'#0a8f4e':'#C8102E'}">${c.con_data}</td>${TR.map(t=>`<td>${c.tramos[t]||'—'}</td>`).join('')}</tr>`).join('')}
<tr style="border-top:2px solid #1d1d1f;font-weight:800"><td style="padding:11px 8px">Total</td><td>${KW.totales.keywords}</td><td>${KW.totales.con_data}</td><td colspan="3" style="font-weight:400;color:#777;font-size:14px">búsquedas al mes, por tramo</td></tr></tbody></table>
<div class="d" style="font-size:14.5px;margin-top:14px;line-height:1.45">La tabla usa los tramos del Planificador; a la derecha, el promedio mensual en Chile (dic 2025 a nov 2026). «Sin data» = menos de 10 búsquedas al mes; no significa que nadie busque.</div></div>
<div><div class="card" style="padding:24px"><div style="font-size:19px;font-weight:800">Con más búsquedas</div><ul class="b" style="margin-top:14px"><li style="font-size:17px;margin-bottom:8px"><b>Casas en venta, al mes:</b> Las Condes ${X.v('casas en venta las condes')}, La Reina ${X.v('casas en venta la reina')}, Vitacura ${X.v('casas en venta vitacura')} y Lo Barnechea ${X.v('casas en venta lo barnechea')}</li><li style="font-size:17px;margin-bottom:8px"><b>Departamentos en venta:</b> Las Condes ${X.v('departamentos en venta las condes')}, Vitacura ${X.v('departamentos en venta vitacura')} y La Dehesa ${X.v('departamentos en venta la dehesa')}</li><li style="font-size:17px;margin-bottom:0"><b>Marca:</b> «cym propiedades», ${X.v('cym propiedades')} al mes</li></ul></div>
<div class="card" style="padding:24px;margin-top:18px;border-left:6px solid #C8102E"><div style="font-size:17px;line-height:1.5;color:#333"><b>Hallazgo:</b> las ${KW.campanas[0].keywords+KW.campanas[1].keywords} palabras de captación (vender o tasar casa o departamento) no tienen data en Google. La captación de dueños se apoya en Meta; en Google pesan los compradores y la marca. <b>Siguiente paso:</b> revisar con CyM el reparto del presupuesto.</div></div></div></div>${ft(10)}</div>`);
// 10
S.push(`<div class="s">${logo}<div class="k">Google Ads · cuándo partir</div><h1>Conviene partir en enero, con el reparto ajustado</h1>
<div style="display:flex;gap:0;margin-top:56px;align-items:stretch">
${[["Con el OK","Encender","Activar con el presupuesto completo. Google necesita 2 a 3 semanas para aprender.","#C8102E"],["Semanas 1 a 3","Dejar aprender","Sin cambios grandes ni pausas: apagar reinicia el aprendizaje. Se limpian las búsquedas que no sirven.","#b26a00"],["Mes 2","Escalar","Si captación de casas pasa de 10 formularios al mes, subir a $1.000.000.","#1d1d1f"],["Marzo","Llegar aprendido","La campaña ya optimizada para quienes planean vender en marzo.","#0a8f4e"]].map((x,i)=>`<div style="flex:1;position:relative;padding:0 14px"><div style="height:8px;background:${x[3]};border-radius:4px"></div><div style="width:26px;height:26px;border-radius:50%;background:${x[3]};position:absolute;top:-9px;left:14px"></div>
<div style="font-size:16px;color:#777;margin-top:34px;font-weight:700">${x[0]}</div><div style="font-size:30px;font-weight:800;margin-top:8px">${x[1]}</div><div class="d" style="font-size:17.5px;margin-top:12px">${x[2]}</div></div>`).join('')}</div>
<div class="card" style="margin-top:56px;display:flex;gap:30px;align-items:center"><div style="font-size:20px;font-weight:800;white-space:nowrap">Para encender</div><div style="font-size:18px;color:#333;line-height:1.5">Reparto ajustado, OK del presupuesto y de los textos, y acceso a la cuenta de Google Ads de CyM. La cuenta está suspendida por un saldo pendiente: hay que regularizarlo para poder encender.</div></div>${ft(11)}</div>`);
// 11
S.push(`<div class="s">${logo}<div class="k">Próximas semanas</div><h1>Cierre de diciembre y partida de enero</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:44px">
${[["Esta semana",["Piloto de captación de dueños: cierra al agotar su presupuesto, cerca del 29-12","Medir otra vez a CyM en ChatGPT y Gemini para San Carlos y Las Condes","Ajustar el reparto de Google Ads y decidir presupuesto y textos"]],["4 al 15 de enero",["Informe de cierre del piloto y decidir si sigue","Cierre de diciembre completo, avisos y orgánico","Medición mensual de IA","Google Ads encendido, si está el OK"]],["Desde el 18 de enero",["Fecha de migración a un solo sitio con Ofinet","Reseñas: 10 por semana hacia 150","LinkedIn y TikTok de CyM al día"]]].map(x=>`<div class="card" style="height:440px"><div style="font-size:24px;font-weight:800;color:#C8102E">${x[0]}</div><ul class="b" style="margin-top:24px">${x[1].map(y=>`<li>${y}</li>`).join('')}</ul></div>`).join('')}</div>${ft(12)}</div>`);
// 12
S.push(`<div class="s dark">${'<img class="logo" src="logo-cym-claro.png">'}<div class="k" style="color:#ff5a6e">Paneles en línea</div><h1 style="color:#fff">Todo esto se ve en línea</h1>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:24px;margin-top:60px">
${[["Panel de seguimiento","Avisos por comuna, orgánico, plan de 90 días, palabras clave de Google e IA","cym-dashboard-liart.vercel.app/seguimiento"],["Reporte SEO y GEO","Nota, posiciones en Google, Search Console y preguntas de IA","mulleryperez.cl/cym"],["Palabras clave de Google","Las 120 palabras del plan, con sus búsquedas al mes en Chile","cym-dashboard-liart.vercel.app/palabras-clave"],["Ejecutivo La Dehesa","Postulantes, costo y experiencia, con datos del formulario","Panel · Captación ejecutivos"]].map(x=>`<div style="background:#2c2c2e;border-radius:22px;padding:28px;height:330px"><div style="font-size:25px;font-weight:800;line-height:1.2">${x[0]}</div><div style="font-size:16.5px;color:#bbb;margin-top:14px;line-height:1.45">${x[1]}</div><div style="font-size:16px;color:#ff5a6e;margin-top:30px;overflow-wrap:anywhere;font-weight:700">${x[2]} ↗</div></div>`).join('')}</div>
<img src="myp-blanco.png" style="position:absolute;left:80px;bottom:50px;height:80px"></div>`);

S.map((h,i)=>{h=h.replace(/<\/h1>/,"</h1><div class=\"body\">");if(h.includes("class=\"body\"")){const k=h.lastIndexOf("<div class=\"ft\">");h=k>0?h.slice(0,k)+"</div>"+h.slice(k):h.replace(/<\/div>$/,"</div></div>")};return h}).forEach((h,i)=>fs.writeFileSync(`${W}/s${String(i+1).padStart(2,'0')}.html`,`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head><body>${h}</body></html>`));
console.log(S.length);
