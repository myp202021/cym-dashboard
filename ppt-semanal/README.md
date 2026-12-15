# PPT semanal CyM · «Cómo vamos» (protocolo desde 15-12-2026)

Plantilla aprobada por Christopher el 15-12-2026 (referencia.pdf). Repetir cada semana con el MISMO esquema y diseño, datos actualizados.

Cómo se arma:
1. Copiar plantilla-15dic2026/ a <fecha>/ y actualizar las cifras dentro de gen.js (cada lámina es un bloque `S.push`).
2. `node gen.js <carpeta>` genera s01.html…s12.html (1600×900).
3. Renderizar cada HTML a PNG con Chrome headless (1600×900) → s01.png…s12.png.
4. Meter los PNG en el pptx (carpeta plan/ = pptx desempaquetado; reemplazar ppt/media y re-zipear) y notas del orador por lámina; exportar PDF.
5. Subir a Drive (mismo archivo de la reunión) y dejar copia en ~/Desktop/Clientes 2026/CyM/.

Láminas (12): portada · 4 cifras grandes (mismos días vs mes anterior) · avisos Meta por comuna (barras + CPL) · por qué mejora · orgánico · plan 90 días · SEO/Search Console · IA (ChatGPT/Gemini) · plan Google Ads · recomendación · próximas semanas · cierre con panel en vivo.
