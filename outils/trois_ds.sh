#!/bin/sh
# TakoTakt DS pour la 3DS : compile takotakt.3dsx, sans rien installer que
# Docker (l'image officielle de devkitPro, 519 Mo la première fois).
#
#   outils/trois_ds.sh          takotakt.3dsx
#   outils/trois_ds.sh MESURE=1 takotakt-mesure.3dsx : la charge du processeur,
#                               écrite sur la carte (takotakt/mesure.txt)
#   outils/trois_ds.sh clean    efface ce qui a été compilé
set -e
cd "$(dirname "$0")/.."
exec docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/takotakt -w /takotakt \
    devkitpro/devkitarm:20260610 make -C 3ds -j8 "$@"
