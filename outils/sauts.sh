#!/bin/bash
# Essaie le passage d'un jeu à l'autre (source/ds/autre_jeu.c) dans melonDS, sans
# toucher à l'écran : les deux ROM d'essai se lancent l'une l'autre toutes seules.
#
#   outils/sauts.sh [démarrages]      huit, d'ordinaire
#
# À chaque démarrage, un jeu dit ce qu'il a retrouvé : TakoTakt DS son projet et
# son tempo, qu'il monte d'un cran avant de partir sans l'enregistrer (il doit
# donc monter d'un à chaque retour) ; le Lab, son son (au premier, il en
# fait un de plusieurs prises, le plus lourd qui soit). TakoTakt DS part son Wi-Fi
# connecté (celui que melonDS imite). « lue en » : le temps de lire l'autre ROM, sur
# une carte imitée, plus vite qu'une vraie. melonDS a ses réglages et
# sa carte à lui (build/sauts/), comme outils/mesurer.sh.
set -e
cd "$(dirname "$0")/.."
voulu=${1:-8}
make SAUTS=1 >/dev/null
make -C labo SAUTS=1 >/dev/null
rm -rf build/sauts
mkdir -p build/sauts/Games
cp takotakt-sauts.nds build/sauts/Games/takotakt.nds
cp labo/takotakt-lab-sauts.nds build/sauts/Games/takotakt-lab.nds
set -o pipefail
CARTE=build/sauts SAUTS=$voulu outils/mesurer.sh takotakt-sauts.nds "$((10 + voulu * 4))" |
    grep --line-buffered -E '^(TakoTakt|  (lue|un son))'
