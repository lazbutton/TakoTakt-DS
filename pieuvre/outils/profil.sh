#!/bin/bash
# Où passe le temps du processeur, fonction par fonction : la ROM relève trois mille fois par seconde l'adresse où elle en est
# (source/ui/profil.h), et ceci remet les noms.
#
#   pieuvre/outils/profil.sh 2           make MESURE=2 PAGE=2 : treize secondes de cette page
#   pieuvre/outils/profil.sh 9 2         la promenade, seulement les images qui suivent un changement de page (sans le 2 : toutes)
#   pieuvre/outils/profil.sh banc        les dessins du banc, l'un après l'autre, sans rien d'autre ; banc env : ceux de banc/source/env.c
#   LIGNES=80 …                          plus de lignes (quarante)
#   QUI=memcmp,strcmp …                  qui appelle ces fonctions
#
# Les parts sont celles du processeur entier (l'attente comprise). Rien ne touche aux réglages de l'utilisateur (outils/mesurer.sh).
set -e
cd "$(dirname "$0")/.."
page=${1:-2} sorte=${2:-1}
if [ "$page" = banc ]; then
    touch banc/source/main.c
    make -C banc -j2 PROFIL=1 ${2:+SEUL=$2} > /dev/null
    nom=banc-crayon-profil
    cd banc
    ../../outils/mesurer.sh "$PWD/$nom.nds" > "build/$nom.txt" || true
else
    make -j2 MESURE=2 PAGE="$page" PROFIL="$sorte" > /dev/null
    nom=takotakt-pieuvre-mesure2-page$page-profil$sorte
    ../outils/mesurer.sh "$PWD/$nom.nds" > "build/$nom.txt" || true
fi
exec python3 - "build/$nom" "${LIGNES:-40}" "${QUI:-}" <<'P'
import bisect, collections, subprocess, sys
nom, lignes, qui = sys.argv[1], int(sys.argv[2]), sys.argv[3]
nm = subprocess.run(['/opt/wonderful/toolchain/gcc-arm-none-eabi/bin/arm-none-eabi-nm', '-n', nom + '.elf'], capture_output=True, text=True).stdout
places = sorted((int(l.split()[0], 16), l.split()[2]) for l in nm.splitlines()
                if len(l.split()) == 3 and l.split()[1] in 'tTwW' and not l.split()[2].startswith('$'))
debuts = [p for p, _ in places]
def ou(a):
    return places[bisect.bisect_right(debuts, a & ~1) - 1][1]
R = []
for l in open(nom + '.txt', errors='replace'):
    m = l.split()
    if l.startswith('Envoye'):
        print(l.rstrip())
    elif l.startswith('P ') and len(m) == 3:
        R.append((int(m[1], 16), int(m[2], 16)))
if not R:
    sys.exit('Rien au journal : ' + nom + '.txt')
print(f'{len(R)} releves')
if qui:         # juste pour une petite fonction qui n'en appelle pas d'autre ; puis les adresses qui reviennent le plus
    for q in qui.split(','):
        L = [(a, b) for a, b in R if ou(a) == q]
        print(f'{q} : {100 * len(L) / len(R):.2f}')
        print('  appelee par', ', '.join(f'{f} {100 * k / len(R):.2f}' for f, k in collections.Counter(ou(b) for _, b in L).most_common(14)))
        print('  aux adresses', ', '.join(f'{a:x} {100 * k / len(R):.2f}' for a, k in collections.Counter(a & ~31 for a, _ in L).most_common(8)))
    sys.exit()
for f, k in collections.Counter(ou(a) for a, _ in R).most_common(lignes):
    print(f'{100 * k / len(R):6.2f}  {f}')
P
