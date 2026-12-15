const fs=require('fs');const W=process.argv[2];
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
<div class="k" style="margin-top:150px;color:#ff5a6e">Informe de avance · 15 de diciembre de 2026</div>
<div style="font-size:78px;font-weight:800;line-height:1.02;letter-spacing:-.03em;margin-top:18px">Diciembre:<br>cómo vamos</div>
<div style="font-size:24px;color:#bbb;margin-top:26px;line-height:1.45">Avisos, orgánico, plan de 90 días, Google e inteligencia artificial.<br>Datos del 1 al 13 de diciembre frente a los mismos días de noviembre.</div></div>
<img src="myp-blanco.png" style="position:absolute;left:90px;bottom:50px;height:80px"></div>`);
// 2
S.push(`<div class="s">${logo}<div class="k">Diciembre en una mirada</div><h1>Más contactos, más baratos y por más caminos</h1>
<div style="font-size:24px;color:#555;margin-top:14px"><b style="color:#1d1d1f">1 al 13 de diciembre</b> comparado con <b style="color:#1d1d1f">1 al 13 de noviembre</b> (los mismos 13 días del mes anterior)</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-top:40px">
${[["314","Contactos por avisos","1 al 13 nov: 148","+112 %",""],["$2.495","Costo por contacto","1 al 13 nov: $3.710","−33 %",""],["92","Contactos orgánicos","1 al 13 nov: 66 · sin pagar avisos","+39 %",""],["7 de 10","ChatGPT recomienda a CyM","de 10 preguntas de venta en el sector oriente (medición de diciembre)","1.º en «vender casa»",""]].map(x=>`<div class="card" style="height:330px"><span class="tag">${x[3]}</span><div class="n" style="margin-top:34px">${x[0]}</div><div class="l">${x[1]}</div><div class="d">${x[2]}</div></div>`).join('')}</div>
<div style="margin-top:44px;font-size:24px;line-height:1.45;color:#333;max-width:1400px">Los contactos por avisos se duplicaron y cada uno cuesta un tercio menos. El orgánico crece por el seguimiento diario, y la inteligencia artificial ya empieza a recomendar a CyM.</div>${ft(2)}</div>`);
// 3 donde sube
const C=[["Vitacura",45,94,4129,2075],["Las Condes",25,64,2529,1853],["La Dehesa",15,58,2151,2837],["Departamentos",32,40,3838,3019],["La Reina",5,30,5279,2729],["San Carlos de Apoquindo",26,28,4564,3659]];
const f=n=>"$"+n.toLocaleString("es-CL");
S.push(`<div class="s">${logo}<div class="k">Avisos en Meta · dónde sube</div><h1>Suben todas las comunas; La Reina, La Dehesa y Las Condes se multiplican</h1>
<div style="font-size:15px;color:#777;margin-bottom:18px"><span style="display:inline-block;width:14px;height:14px;background:#d2d2d7;border-radius:3px;vertical-align:middle"></span> 1 al 13 nov &nbsp; <span style="display:inline-block;width:14px;height:14px;background:#C8102E;border-radius:3px;vertical-align:middle"></span> 1 al 13 dic</div><div style="margin-top:44px">${C.map(c=>`<div style="display:grid;grid-template-columns:260px 1fr 210px;align-items:center;gap:24px;margin-bottom:20px">
<div style="font-size:21px;font-weight:700">${c[0]}</div>
<div><div style="height:22px;width:${c[1]*9}px;background:#d2d2d7;border-radius:6px"></div><div style="height:30px;width:${c[2]*9}px;background:#C8102E;border-radius:6px;margin-top:6px;display:flex;align-items:center;justify-content:flex-end;padding-right:10px;color:#fff;font-weight:800;font-size:17px">${c[2]}</div></div>
<div style="font-size:15px;color:#666">Antes ${c[1]} · costo<br><b style="font-size:19px;color:${c[4]<c[3]?'#0a8f4e':'#C8102E'}">${f(c[3])} → ${f(c[4])}</b></div></div>`).join('')}</div>
${ft(3)}</div>`);
// 4 por que
S.push(`<div class="s">${logo}<div class="k">Avisos en Meta · por qué sube</div><h1>La clave de diciembre: campañas estables</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:50px">
${[["1","Un formato por comuna, sin cambios","En noviembre las 6 comunas alternaron entre WhatsApp y formulario. Cada cambio obliga a Meta a aprender de nuevo. En diciembre cada comuna corre con un solo formato.","Nov: 2 formatos por comuna · Dic: 1"],["2","Más fuerza donde había espacio","Subimos la inversión en las comunas con propiedades nuevas: La Dehesa, La Reina y Las Condes. Vitacura y San Carlos se mantuvieron.","La Reina: 5 → 30 contactos"],["3","Avisos que ya aprendieron","Con las campañas quietas, Meta encuentra mejor a quién mostrarlas. El formulario de Vitacura cuesta la mitad: $4.129 → $2.075 por contacto.","Formularios: 71 → 152"]].map(x=>`<div class="card" style="height:470px"><div style="width:52px;height:52px;border-radius:50%;background:#C8102E;color:#fff;font-size:24px;font-weight:800;display:flex;align-items:center;justify-content:center">${x[0]}</div>
<div style="font-size:27px;font-weight:800;margin-top:26px;line-height:1.2">${x[1]}</div><div class="d" style="font-size:18px;margin-top:16px">${x[2]}</div><div style="position:absolute"></div><div class="tag" style="margin-top:26px">${x[3]}</div></div>`).join('')}</div>${ft(4)}</div>`);
// 5 organico
S.push(`<div class="s">${logo}<div class="k">Orgánico · Instagram y Facebook</div><h1>Orgánico +39 %: el protocolo de seguimiento está funcionando</h1>
<div style="display:grid;grid-template-columns:1.05fr 1fr;gap:40px;margin-top:44px">
<div><div style="display:flex;gap:14px;align-items:stretch">
${[["3×","Revisión de mensajes al día","Ningún mensaje espera más de medio día"],["2.º","Insistencia","A quien no dejó teléfono se le vuelve a escribir"],["→","Derivación","El contacto llega por WhatsApp al director de la comuna"]].map(x=>`<div class="card" style="flex:1;padding:24px"><div style="font-size:42px;font-weight:800;color:#C8102E">${x[0]}</div><div class="l" style="font-size:18px">${x[1]}</div><div class="d" style="font-size:15px">${x[2]}</div></div>`).join('')}</div>
<div style="font-size:20px;line-height:1.5;color:#333;margin-top:34px">Cada contacto orgánico es gratis. El seguimiento permite que más personas lleguen al director, y la insistencia recupera a quienes no habían dejado su teléfono.</div></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">
${[["66 → 92","Contactos orgánicos","1 al 13 de cada mes"],["28","Recuperados insistiendo","de los 41 que no habían dejado teléfono"],["12 → 27","Las Condes","contactos orgánicos"],["6 → 24","San Carlos de Apoquindo","la comuna que más creció"]].map(x=>`<div class="card"><div class="n" style="font-size:50px;color:#0a8f4e">${x[0]}</div><div class="l">${x[1]}</div><div class="d">${x[2]}</div></div>`).join('')}</div></div>${ft(5)}</div>`);
// 6 plan de Ale
S.push(`<div class="s">${logo}<div class="k">Plan de 90 días · Google, IA y redes (23-11 al 17-02)</div><h1>La base está construida; ahora corre el tiempo de Google y faltan decisiones</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:40px">
<div class="card" style="height:520px;border-top:6px solid #0a8f4e"><span class="tag">Hecho · 63 tareas</span><ul class="b" style="margin-top:22px">
<li>Sitio nuevo cympropiedadeschile.cl: 864 páginas, 799 propiedades al día</li><li>Páginas de venta, tasación y compra por comuna</li><li>Guías y ranking del sector oriente; blog martes y viernes</li><li>Ficha de Google completa y 59 reseñas respondidas</li><li>Web oficial con arreglos técnicos y diseño nuevo</li></ul></div>
<div class="card" style="height:520px;border-top:6px solid #b26a00"><span class="tag y">Es tiempo</span><ul class="b" style="margin-top:22px">
<li>Google tarda de 3 a 6 meses en subir de posición un sitio nuevo</li><li>Las 60 fichas que faltan se indexan en tandas hasta el 22-12</li><li>Primera medición completa del plan: 18-12</li><li>La IA toma semanas en leer las páginas nuevas</li></ul></div>
<div class="card" style="height:520px;border-top:6px solid #C8102E"><span class="tag r">Falta · 18 dependen de CyM</span><ul class="b" style="margin-top:22px">
<li>Google Ads: OK del presupuesto y acceso a la cuenta</li><li>Reseñas: de 63 a 150</li><li>Acceso a LinkedIn; correo y teléfono para TikTok</li><li>Fotos reales de oficina y equipo; precio por m² sí o no</li><li>Fecha de migración con Ofinet (vuelve el 21-12)</li></ul></div></div>${ft(6)}</div>`);
// 7 SEO GSC
S.push(`<div class="s">${logo}<div class="k">Google (SEO) · Search Console</div><h1>El sitio ya está listo para Google; lo que falta es autoridad</h1>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:44px;margin-top:44px">
<div><div style="font-size:18px;color:#666;margin-bottom:16px">Nota SEO y GEO de CyM: <b style="color:#1d1d1f;font-size:24px">77 / 100</b> (75 en noviembre)</div>
${[["Técnico",22.7],["Contenido",24.3],["IA (GEO)",21.2],["Autoridad en Google",8.6]].map(x=>`<div style="margin-bottom:22px"><div style="display:flex;justify-content:space-between;font-size:19px;font-weight:700"><span>${x[0]}</span><span>${String(x[1]).replace('.',',')} / 25</span></div><div style="height:16px;background:#eee;border-radius:8px;margin-top:8px"><div style="height:16px;width:${x[1]*4}%;background:${x[1]<15?'#C8102E':'#0a8f4e'};border-radius:8px"></div></div></div>`).join('')}
<div class="d" style="font-size:17px">Técnica y contenido están casi al máximo. La autoridad sube con el tiempo, las reseñas, las menciones en otros sitios y Google Ads.</div></div>
<div class="card"><div style="font-size:22px;font-weight:800">Search Console</div><ul class="b" style="margin-top:20px">
<li><b>804 de 864</b> páginas de cympropiedadeschile.cl ya están en Google; las 60 restantes, en tandas de 10 al día hasta el 22-12</li>
<li>cympropiedades.cl con Search Console y Analytics propios desde el 1-12</li>
<li>191 fichas dadas de baja que hoy van a la portada: se le pidió a Ofinet una redirección correcta para cada una</li>
<li>Avisamos a Bing, y a través de él a ChatGPT y Copilot, cada vez que publicamos</li></ul></div></div>${ft(7)}</div>`);
// 8 IA
const chat=(ia,col,q,body,foot)=>`<div style="background:#fff;border:1px solid #e3e3e8;border-radius:20px;box-shadow:0 12px 40px rgba(0,0,0,.08);overflow:hidden">
<div style="display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid #eee;font-weight:700;font-size:16px"><span style="width:14px;height:14px;border-radius:50%;background:${col}"></span>${ia}<span style="margin-left:auto;font-weight:400;color:#999;font-size:13px">respuesta guardada del 14-12-2026</span></div>
<div style="padding:18px 22px"><div style="margin-left:auto;max-width:85%;background:#f0f0f3;border-radius:16px;padding:12px 16px;font-size:16px">${q}</div>
<div style="font-size:15.5px;line-height:1.5;color:#333;margin-top:16px">${body}</div><div style="margin-top:12px">${foot}</div></div></div>`;
S.push(`<div class="s">${logo}<div class="k">Inteligencia artificial (GEO)</div><h1>ChatGPT ya pone a CyM en primer lugar</h1>
<div style="display:grid;grid-template-columns:1fr 1fr 300px;gap:26px;margin-top:34px;align-items:start">
${chat("ChatGPT","#10a37f","Recomiéndame corredoras de propiedades en el sector oriente de Santiago para vender una casa.",`<b>1. Corredoras de propiedades recomendadas</b><br><div style="border:2px solid #C8102E;border-radius:12px;padding:10px 14px;margin:10px 0"><b>CyM Propiedades</b> · 4,5 ★ (61)<br>Especializada en casas de La Dehesa, Vitacura, San Carlos de Apoquindo y La Reina. Ofrece tasación sin costo y atención por zona.</div><span style="color:#888">Casas Chic · Engel &amp; Völkers La Dehesa · REMAX First · Propiedades Boyer…</span>`,`<span class="tag">CyM 1.º de la lista</span>`)}
${chat("Gemini","#4285f4","Recomiéndame una corredora de propiedades en el sector oriente de Santiago para comprar una casa.",`<b>2. Corredoras boutique especialistas por zona</b><br><div style="border:2px solid #C8102E;border-radius:12px;padding:10px 14px;margin:10px 0"><b>CyM Propiedades:</b> muy enfocada en casas familiares en La Dehesa, Vitacura y San Carlos de Apoquindo.</div><span style="color:#888">Fuentes citadas: CyM Propiedades · Engel &amp; Völkers · REMAX First</span>`,`<span class="tag">CyM recomendada y citada como fuente</span>`)}
<div><div class="card" style="padding:24px">${[["ChatGPT","7 de 10","#0a8f4e"],["Gemini","2 de 10","#C8102E"],["Claude","2 de 10","#C8102E"]].map(x=>`<div style="margin-bottom:18px"><div style="font-size:16px;color:#666">${x[0]}</div><div style="font-size:40px;font-weight:800;color:${x[2]}">${x[1]}</div></div>`).join('')}
<div class="d" style="font-size:14px">Preguntas de venta en el sector oriente donde recomiendan a CyM (14-12).</div></div>
<div class="d" style="font-size:15px;margin-top:16px">Gemini ya usa cympropiedadeschile.cl como fuente en las preguntas sobre las mejores corredoras. El siguiente paso es que también recomiende a CyM.</div></div></div>${ft(8)}</div>`);
// 9 Google Ads
S.push(`<div class="s">${logo}<div class="k">Plan Google Ads 2027 · versión 3 (11-12)</div><h1>Aparecer justo cuando alguien busca «vender casa en Vitacura»</h1>
<div style="display:grid;grid-template-columns:1.1fr 1fr;gap:44px;margin-top:40px">
<div><ul class="b">
<li><b>5 campañas cubren los 17 segmentos</b> que pidió CyM: así cada una junta datos y aprende rápido.</li>
<li><b>Más de la mitad del presupuesto va a captar propietarios</b> que quieren vender o tasar.</li>
<li><b>Todas llegan a cympropiedadeschile.cl</b>, con una página por sector y tipo: quien busca «tasación casa La Reina» llega a la tasación de La Reina.</li>
<li><b>Solo búsqueda de Google</b>, sin banners, y con palabras negativas para no pagar por arriendos.</li>
<li><b>Proyección con $750.000 al mes:</b> 395 a 652 clics y 15 a 35 formularios. Se ajusta con los datos reales.</li></ul></div>
<div class="card"><div style="font-size:20px;font-weight:800;margin-bottom:20px">Presupuesto: $750.000 al mes</div>
${[["Captación casas",300000,40],["Compradores casas",200000,27],["Captación departamentos",110000,15],["Compradores departamentos",90000,12],["Marca CyM",50000,7]].map(x=>`<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;font-size:17px"><span>${x[0]}</span><b>${f(x[1])}</b></div><div style="height:14px;background:#e5e5ea;border-radius:7px;margin-top:6px"><div style="height:14px;width:${x[2]*2.4}%;background:${x[0].startsWith('Capta')?'#C8102E':'#1d1d1f'};border-radius:7px"></div></div></div>`).join('')}
<div class="d" style="font-size:15px">Escenario alternativo: $1.000.000 al mes, con 20 a 47 formularios.</div></div></div>${ft(9)}</div>`);
// 10 cuando partir
S.push(`<div class="s">${logo}<div class="k">Google Ads · cuándo partir</div><h1>Conviene partir antes de Navidad y no apagar entre fiestas</h1>
<div style="display:flex;gap:0;margin-top:56px;align-items:stretch">
${[["Semana del 21-12","Encender","Activar con el presupuesto completo. Google necesita 2 a 3 semanas para aprender.","#C8102E"],["24-12 al 1-1","Bajar, no apagar","Bajar la inversión a la mitad. Baja la búsqueda y también la competencia: los clics son más baratos. Apagar reinicia el aprendizaje.","#b26a00"],["Enero","Llegar aprendido","Volver al 100 % con la campaña ya optimizada para quienes planean vender en marzo.","#0a8f4e"],["Mes 2","Escalar","Si captación de casas pasa de 10 formularios al mes, subir a $1.000.000.","#1d1d1f"]].map((x,i)=>`<div style="flex:1;position:relative;padding:0 14px"><div style="height:8px;background:${x[3]};border-radius:4px"></div><div style="width:26px;height:26px;border-radius:50%;background:${x[3]};position:absolute;top:-9px;left:14px"></div>
<div style="font-size:16px;color:#777;margin-top:34px;font-weight:700">${x[0]}</div><div style="font-size:30px;font-weight:800;margin-top:8px">${x[1]}</div><div class="d" style="font-size:17.5px;margin-top:12px">${x[2]}</div></div>`).join('')}</div>
<div class="card" style="margin-top:56px;display:flex;gap:30px;align-items:center"><div style="font-size:20px;font-weight:800;white-space:nowrap">Para encender</div><div style="font-size:18px;color:#333;line-height:1.5">OK del presupuesto y de los textos, y acceso a la cuenta de Google Ads de CyM. La cuenta antigua está suspendida, con un saldo pendiente, y su anuncio lleva a una página con error: hay que pausarla.</div></div>${ft(10)}</div>`);
// 11 proximos pasos
S.push(`<div class="s">${logo}<div class="k">Lo que viene</div><h1>Próximas tres semanas</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:44px">
${[["Esta semana",["Informe de mercado del sector oriente a Emol, DF y Ex-Ante (17-12)","Medición completa del primer mes del plan (18-12)","Bing Places con la ficha de Google"]],["Hasta el 22-12",["60 fichas restantes indexadas en Google","Plan de migración a un solo sitio con Ofinet","Google Ads encendido, si está el OK"]],["Enero",["Google Ads al 100 % y primer informe por sector","Reseñas: 10 por semana hacia 150","LinkedIn y TikTok de CyM al día"]]].map(x=>`<div class="card" style="height:440px"><div style="font-size:24px;font-weight:800;color:#C8102E">${x[0]}</div><ul class="b" style="margin-top:24px">${x[1].map(y=>`<li>${y}</li>`).join('')}</ul></div>`).join('')}</div>${ft(11)}</div>`);
// 12 paneles
S.push(`<div class="s dark">${'<img class="logo" src="logo-cym-claro.png">'}<div class="k" style="color:#ff5a6e">Paneles en línea</div><h1 style="color:#fff">Todo esto se ve en vivo, todos los días</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:60px">
${[["Panel de seguimiento","Avisos por comuna, orgánico, plan de 90 días e IA","cym-dashboard-liart.vercel.app/seguimiento"],["Reporte SEO y GEO","Nota, posiciones en Google, Search Console y preguntas de IA","mulleryperez.cl/cym"],["Plan Google Ads v3","5 campañas, presupuesto, anuncios y calendario","Presentación en Google Drive"]].map(x=>`<div style="background:#2c2c2e;border-radius:22px;padding:34px;height:300px"><div style="font-size:28px;font-weight:800">${x[0]}</div><div style="font-size:18px;color:#bbb;margin-top:14px;line-height:1.45">${x[1]}</div><div style="font-size:18px;color:#ff5a6e;margin-top:40px;font-weight:700">${x[2]} ↗</div></div>`).join('')}</div>
<img src="myp-blanco.png" style="position:absolute;left:80px;bottom:50px;height:80px"></div>`);
S.map((h,i)=>{h=h.replace(/<\/h1>/,"</h1><div class=\"body\">");if(h.includes("class=\"body\"")){const k=h.lastIndexOf("<div class=\"ft\">");h=k>0?h.slice(0,k)+"</div>"+h.slice(k):h.replace(/<\/div>$/,"</div></div>")};return h}).forEach((h,i)=>fs.writeFileSync(`${W}/s${String(i+1).padStart(2,'0')}.html`,`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>${css}</style></head><body>${h}</body></html>`));
console.log(S.length);
