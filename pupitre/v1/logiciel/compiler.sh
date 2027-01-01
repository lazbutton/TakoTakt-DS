#!/bin/sh
# Compile le logiciel du Pupitre pour l'ESP32-S3 : ./compiler.sh ; le fichier à mettre sur la carte : pupitre.bin (à l'adresse 0).
# Un seul fichier pour toutes les cartes DevKitC-1 (N8, N8R2, N8R8, N16, N16R8) : 4 Mo de flash, lus en DIO, sans mémoire PSRAM.
set -e
cd "$(dirname "$0")"
FQBN="esp32:esp32:esp32s3:USBMode=default,CDCOnBoot=default,MSCOnBoot=default,DFUOnBoot=default,UploadMode=default,FlashMode=dio,FlashSize=4M,PartitionScheme=huge_app,PSRAM=disabled,CPUFreq=240,DebugLevel=error"
arduino-cli compile --fqbn "$FQBN" --jobs 2 --warnings all --build-path "$PWD/.compile" pupitre
# pupitre.bin : tout, sans le blanc de la fin, pour une carte neuve (il efface aussi ce qu'elle avait appris).
python3 - <<'FIN'
def lire(n): return open('.compile/' + n, 'rb').read()
coeur = lire('pupitre.ino.bin'); b = bytearray(b'\xff' * (0x10000 + len(coeur)))
for ou, d in ((0, lire('pupitre.ino.bootloader.bin')), (0x8000, lire('pupitre.ino.partitions.bin')), (0xE000, lire('boot_app0.bin')), (0x10000, coeur)): b[ou:ou + len(d)] = d
assert bytes(b) == lire('pupitre.ino.merged.bin')[:len(b)], 'le fichier assemblé ne ressemble pas à celui du paquet'
open('pupitre.bin', 'wb').write(b); print('pupitre.bin :', len(b), 'octets')
FIN
