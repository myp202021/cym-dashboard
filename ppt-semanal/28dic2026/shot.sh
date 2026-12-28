#!/bin/bash
# PNG en 4 procesos paralelos con perfil propio
cd "$(dirname "$0")"; W=$PWD
f(){ T=$(mktemp -d); "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="$T" --disable-gpu --hide-scrollbars --window-size=1600,900 --screenshot="$W/s$1.png" "file://$W/s$1.html" >/dev/null 2>&1; }
export -f f; export W; printf '%s\n' ${@:-01 02 03 04 05 06 07 08 09 10 11 12 13} | xargs -P4 -I{} bash -c 'f {}'
