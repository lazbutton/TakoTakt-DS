#!/bin/bash
# Écrit build/maquettes-batterie/pads.json (ce que montrent les pads), puis les dessins des deux contrôleurs.
cd "$(dirname "$0")"
S=../../build/maquettes-batterie
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir="${TMPDIR:-/tmp}/takotakt-planches-chrome" --allow-file-access-from-files --mute-audio --virtual-time-budget=4000 --dump-dom "file://$PWD/pads.html" 2>/dev/null |
  python3 -c "import sys,re,json,html; t=sys.stdin.read(); d=json.loads(html.unescape(re.search(r'<pre id=\"p\">(\{.*?)</pre>',t,re.S).group(1))); json.dump(d,open('$S/pads.json','w'))"
python3 manettes.py
