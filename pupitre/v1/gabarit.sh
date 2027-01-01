#!/bin/sh
# Le PDF du montage, à l'échelle 1 : ./gabarit.sh  (écrit montage-v1.pdf) ; ./gabarit.sh --noire ou --blanche : la façade seule (facade-noire.pdf, facade-blanche.pdf)
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/gabarit.XXXXXX")
SORTIE=montage-v1.pdf; case "$1" in --blanche|--noire) SORTIE=facade-${1#--}.pdf ;; esac
node gabarit.mjs "$tmp/gabarit.html" $1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-first-run --user-data-dir="$tmp/profil" --allow-file-access-from-files --no-pdf-header-footer --print-to-pdf="$tmp/brut.pdf" "file://$tmp/gabarit.html" 2>/dev/null
node echelle.mjs "$tmp/brut.pdf" "$SORTIE"
rm -rf "$tmp"
