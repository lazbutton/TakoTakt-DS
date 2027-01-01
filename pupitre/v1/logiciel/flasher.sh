#!/bin/sh
# Met le logiciel sur la carte du Pupitre, branchée à ce Mac par sa prise marquée USB : ./flasher.sh [--neuf]
#   --neuf : comme une carte neuve, il oublie aussi ses réglages, ses molettes et les appareils connus.
# Rien à installer : tout vient du paquet ESP32 d'arduino-cli. Une carte qui a déjà ce logiciel redémarre d'elle-même ; une carte
# neuve demande une fois ses deux boutons.
set -e
NEUF=$1
cd "$(dirname "$0")"
PAQUET="$HOME/Library/Arduino15/packages/esp32/tools/esptool_py"
ESPTOOL=$(ls -d "$PAQUET"/*/esptool 2>/dev/null | tail -1)
[ -x "$ESPTOOL" ] || { echo "Il manque le paquet ESP32 d'arduino-cli (arduino-cli core install esp32:esp32)."; exit 1; }
[ -f .compile/pupitre.ino.bin ] || ./compiler.sh
./outils.sh
prise() { ls /dev/cu.usbmodem* /dev/cu.usbserial* /dev/cu.wchusbserial* /dev/cu.SLAB_USBtoUART* 2>/dev/null | head -1; }

if .compile/parler la >/dev/null 2>&1; then
  echo "Le Pupitre est là : il redémarre pour recevoir son logiciel."
  .compile/parler logiciel >/dev/null
  sleep 2
elif .compile/direct logiciel >/dev/null 2>&1; then       # branchée, mais le Mac a perdu son MIDI : droit par la prise
  echo "Le Pupitre est là, sans son MIDI : il redémarre pour recevoir son logiciel."
  sleep 2
elif [ -f /Volumes/CIRCUITPY/boot_out.txt ] && [ -n "$(prise)" ]; then
  echo "La carte est sous CircuitPython : elle redémarre pour recevoir son logiciel. (Le disque CIRCUITPY disparaît, c'est normal.)"
  NEUF=--neuf                     # rien à garder de l'ancien programme
  python3 outils/chargeur.py "$(prise)"
  n=0; while [ -d /Volumes/CIRCUITPY ] && [ $n -lt 20 ]; do sleep 0.5; n=$((n + 1)); done
  sleep 2
fi
P=$(prise); n=0
if [ -z "$P" ]; then
  echo "J'attends la carte, par sa prise marquée USB."
  echo "Neuve : tenir BOOT, un coup sur RST, lâcher BOOT."
fi
while [ -z "$P" ] && [ $n -lt 240 ]; do sleep 0.5; n=$((n + 1)); P=$(prise); done
[ -n "$P" ] || { echo "Pas de carte en deux minutes. Le câble porte-t-il les données ? La prise est-elle celle marquée USB ?"; exit 1; }

echo "La carte est sur $P."
C=.compile
if [ "$NEUF" = "--neuf" ]; then
  "$ESPTOOL" --chip esp32s3 --port "$P" --baud 921600 write-flash 0x0 pupitre.bin
else
  "$ESPTOOL" --chip esp32s3 --port "$P" --baud 921600 write-flash 0x0 $C/pupitre.ino.bootloader.bin 0x8000 $C/pupitre.ino.partitions.bin 0xe000 $C/boot_app0.bin 0x10000 $C/pupitre.ino.bin
fi

echo "Écrit. J'attends qu'il se réveille."
n=0; while [ $n -lt 24 ]; do
  sleep 0.5; n=$((n + 1))
  if R=$($C/parler la 2>/dev/null); then echo "C'est fait : $R."; exit 0; fi
done
echo "Le logiciel est écrit, mais il ne répond pas encore : débrancher la carte et la rebrancher, ou un coup sur RST."
