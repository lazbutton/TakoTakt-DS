#!/bin/sh
# TakoTakt DS : la carte SD pour Delta (iPhone), dans build/delta/.
#
# Delta n'a pas de réglage pour la carte des homebrews, mais son melonDS lit
# Cores/melonDS/melonDS.ini dans les documents de Delta (Config::Load de
# melonDS 0.9.5) : ce fichier y allume la carte DLDI, l'image dldi.bin à
# côté. Delta ne sait pas créer l'image : elle est faite ici, FAT16 de 64 Mo,
# vide. Voir LISEZMOI.md, « Dans Delta (iPhone) ».
set -e
cd "$(dirname "$0")/.."
mkdir -p build/delta
cd build/delta
if [ -e dldi.bin ]; then
    echo "build/delta/dldi.bin existe déjà (il peut porter des projets) : l'effacer d'abord." >&2
    exit 1
fi
printf 'DLDIEnable=1\nDLDISDPath=dldi.bin\nDLDISize=0\nDLDIReadOnly=0\nDLDIFolderSync=0\n' > melonDS.ini
mkfile -n 64m dldi.bin
disque=$(hdiutil attach -imagekey diskimage-class=CRawDiskImage -nomount dldi.bin 2>/dev/null | awk 'NR == 1 { print $1 }')
newfs_msdos -F 16 -v TAKOTAKT "$disque" >/dev/null
hdiutil detach "$disque" >/dev/null 2>&1
chmod 644 dldi.bin
echo "build/delta/melonDS.ini et build/delta/dldi.bin : à copier dans Delta, Cores/melonDS/."
