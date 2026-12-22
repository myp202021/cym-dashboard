#!/bin/bash
# Arma PNG, pptx y pdf de la semana desde gen.js/deck.js (datos del panel). Uso: ./armar.sh
cd "$(dirname "$0")" && W=$PWD
node gen.js . >/dev/null || exit 1
rm -f s??.png
for i in 01 02 03 04 05 06 07 08 09 10 11 12 13; do "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1600,900 --screenshot="$W/s$i.png" "file://$W/s$i.html" >/dev/null 2>&1; done
python3 - <<'P'
open('todo.html','w').write('<html><head><style>@page{size:1600px 900px;margin:0}body{margin:0}img{width:1600px;height:900px;display:block;page-break-after:always}</style></head><body>'+''.join(f'<img src="s{i:02d}.png">' for i in range(1,14))+'</body></html>')
P
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$W/CyM_Diciembre_como_vamos_22dic2026.pdf" "file://$W/todo.html" >/dev/null 2>&1
node deck.js "$W" "$W/CyM_Diciembre_como_vamos_22dic2026.pptx"
ls -la *.pptx *.pdf
