#!/bin/sh
# Un dossier neuf (un worktree) prêt en quelques secondes, d'après un dossier déjà compilé. À la racine du neuf :
#
#   sh outils/dossier_neuf.sh ../<dossier déjà compilé>
#
# Tout est cloné (APFS : ni temps ni place) : les modules de l'app, ce que fabriquent les contrats, l'app construite et les
# programmes du moteur. De quoi passer tout de suite les essais de l'app, avec fenêtre ou sans. Qui touche au moteur le
# compile ensuite chez lui (FILS=2 make -C mac moteur, en arrière-plan) : ses objets portent le chemin de leur dossier.
# L'ancien n'est que lu.
set -e
de=${1:?"dossier_neuf : le dossier déjà compilé, par exemple ../autre-dossier"}
[ -x "$de/mac/build/moteur/atelier-moteur" ] || { echo "dossier_neuf : rien de compilé dans $de"; exit 1; }
[ -d mac/app ] || { echo "dossier_neuf : à lancer à la racine du dossier neuf"; exit 1; }
cloner() {
    [ -e "$de/$1" ] || return 0
    [ -e "$1" ] && { echo "déjà là, laissé : $1"; return 0; }
    mkdir -p "$(dirname "$1")"
    cp -cRp "$de/$1" "$1"
}
for c in mac/app/node_modules mac/moteur/gen mac/app/src/gen mac/build/app; do cloner "$c"; done
for f in "$de"/mac/build/moteur/*; do
    case $(basename "$f") in
        CMake* | Makefile | cmake_install.cmake | *.log | atelier-essais) ;;
        *) cloner "mac/build/moteur/$(basename "$f")" ;;
    esac
done
python3 mac/contrats/generer.py
echo "dossier_neuf : prêt"
