#!/bin/sh
# Une photo de la maquette, sans fenêtre : ./photo.sh sortie.png largeur hauteur [échelle] [attente en ms] [#ancre]
# Le serveur local de la maquette doit tourner (port 8141).
tmp=$(mktemp -d "${TMPDIR:-/tmp}/v1.XXXXXX")
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-first-run --mute-audio --user-data-dir="$tmp" --hide-scrollbars --window-size="$2,$3" --force-device-scale-factor="${4:-2}" --virtual-time-budget="${5:-5000}" --screenshot="$1" "http://localhost:8141/?$$#muet${6:-}" 2>/dev/null
rm -rf "$tmp"
