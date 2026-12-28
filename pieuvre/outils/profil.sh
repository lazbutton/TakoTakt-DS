#!/bin/bash
# Où passe le temps du processeur, fonction par fonction : la ROM relève trois mille fois par seconde l'adresse où elle en est
# (source/ui/profil.h), et ceci remet les noms.
#
#   pieuvre/outils/profil.sh 2           make MESURE=2 PAGE=2 : treize secondes de cette page
#   pieuvre/outils/profil.sh 9 2         la promenade, seulement les images qui suivent un changement de page (sans le 2 : toutes)
#   pieuvre/outils/profil.sh banc        les dessins du banc, l'un après l'autre, sans rien d'autre
#   LIGNES=80 …                          plus de lignes (quarante)
#
# Les parts sont celles du processeur entier (l'attente comprise). Rien ne touche aux réglages de l'utilisateur (outils/mesurer.sh).
set -e
cd "$(dirname "$0")/.."
page=${1:-2} sorte=${2:-1}
if [ "$page" = banc ]; then
    make -C banc -j2 PROFIL=1 > /dev/null
    nom=banc-crayon-profil
    cd banc
    ../../outils/mesurer.sh "$PWD/$nom.nds" > "build/$nom.txt" || true
else
    make -j2 MESURE=2 PAGE="$page" PROFIL="$sorte" > /dev/null
    nom=takotakt-pieuvre-mesure2-page$page-profil$sorte
    ../outils/mesurer.sh "$PWD/$nom.nds" > "build/$nom.txt" || true
fi
exec python3 - "build/$nom" "${LIGNES:-40}" <<'P'
import bisect, collections, subprocess, sys
nom, lignes = sys.argv[1], int(sys.argv[2])
nm = subprocess.run(['/opt/wonderful/toolchain/gcc-arm-none-eabi/bin/arm-none-eabi-nm', '-n', nom + '.elf'], capture_output=True, text=True).stdout
places = sorted((int(l.split()[0], 16), l.split()[2]) for l in nm.splitlines()
                if len(l.split()) == 3 and l.split()[1] in 'tTwW' and not l.split()[2].startswith('$'))
debuts = [p for p, _ in places]
n, tout = collections.Counter(), 0
for l in open(nom + '.txt'):
    m = l.split()
    if l.startswith('Envoye'):
        print(l.rstrip())
    if l.startswith('Profil'):
        tout = int(m[2])
    elif l.startswith('P ') and len(m) == 3:
        n[places[bisect.bisect_right(debuts, int(m[1], 16) + 15) - 1][1]] += int(m[2])
if not tout:
    sys.exit('Rien au journal : ' + nom + '.txt')
print(f'{tout} releves')
for f, k in n.most_common(lignes):
    print(f'{100 * k / tout:6.2f}  {f}')
P
