#!/bin/bash
# Le passage au Lab et retour, avec cette ROM : outils/sauts.sh de la racine (son mode d'emploi en tête), posée comme elle l'est
# sur la carte : Games/takotakt.nds, à côté du Lab ; et, si on veut, avec les fichiers d'une vraie carte (CARTE_DE).
#
#   pieuvre/outils/sauts.sh [démarrages]      huit, d'ordinaire
#
# À chaque démarrage, un jeu dit ce qu'il a retrouvé : le tempo monte d'un à chaque retour. melonDS a ses réglages et sa carte à lui
# (pieuvre/build/sauts/).
set -e
cd "$(dirname "$0")/.."
voulu=${1:-8}
make -j2 SAUTS=1 > /dev/null
make -C ../labo -j2 SAUTS=1 > /dev/null
rm -rf build/sauts
mkdir -p build/sauts/Games
cp takotakt-pieuvre-sauts.nds build/sauts/Games/takotakt.nds
cp ../labo/takotakt-lab-sauts.nds build/sauts/Games/takotakt-lab.nds
[ -z "${CARTE_DE:-}" ] || cp -R "$CARTE_DE" build/sauts/takotakt       # (carte.sh essayer : les morceaux, les réglages et les sons d'une carte)
set -o pipefail
CARTE="$PWD/build/sauts" SAUTS=$voulu ../outils/mesurer.sh "$PWD/build/sauts/Games/takotakt.nds" "$((10 + voulu * 4))" |
    grep --line-buffered -E '^(TakoTakt|  (lue|un son))'
