#!/bin/bash
# Tout refaire quand une forme change : la place libre, les trajets, l'onglet et ses tables. ./refaire.sh COMMANDE_CAD PROJET
set -e; cad="$1"; P="$2"; ici="$(cd "$(dirname "$0")" && pwd)"; cd "$ici"
[ -f g_bas.txt ] || python3 -c "
def g(f, n, o):
    with open(f, 'w') as h:
        for z in range(n[2]):
            for y in range(n[1]): h.writelines(f'{o[0]+x} {o[1]+y} {o[2]+z}\n' for x in range(n[0]))
g('g_bas.txt', (131, 107, 64), (-65, -53, -1)); g('g_haut.txt', (137, 111, 65), (-68, -55, -1))"
rm -f ./*.out; $cad model.check "$P" "{\"probes\":[{\"file\":\"$ici/g_bas.txt\",\"bodies\":[\"bac\",\"cale_1\",\"cale_2\",\"cale_3\",\"cale_4\",\"carte\",\"prises_molettes\",\"prises_ecran\"]},{\"file\":\"$ici/g_haut.txt\",\"bodies\":[\"couvercle\",\"ecran\",\"encodeurs\",\"plaque\",\"adaptateur\"]}]}" | grep -E "ERROR" || true
python3 grille.py; rm -f ./*.out; clang -O3 -ffast-math -o fils fils.c; clang -O3 -ffast-math -o passe passe.c; python3 bouts.py 172 | head -1
./fils bouts.txt > tables.json 2> trajet.txt; grep serré trajet.txt; ./fils bouts.txt tendu 2>&1 >/dev/null | grep -E "^fil" | sort -t: -k2 -r | head -3; ./passe | awk -F'place ' '{split($2,a," "); if ($0 !~ /ouvert (  0|100)/ && (m==""||a[1]<m)) {m=a[1]; l=$0}} END {print "couvercle, au plus serré : " l}'
python3 onglet.py "$P"; $cad tab.packTables "$P" "{\"tab\":\"voir_dedans\",\"file\":\"$ici/tables-unites.json\",\"uses\":[\"bac\",\"couvercle\",\"ecran\",\"encodeurs\",\"plaque\",\"adaptateur\",\"carte\",\"cale_1\",\"cale_2\",\"cale_3\",\"cale_4\",\"prises_molettes\",\"prises_ecran\"]}" | grep -E "ERROR|voir_dedans.*(WARN|out)" || echo "tables rangées"
