#!/bin/bash
# La ROM se promène seule sur toutes ses pages en jouant (make MESURE=2 PAGE=9), dans un melonDS à part, le temps qu'on veut, en minutes
# de la DS ; elle ouvre l'un après l'autre les projets de la carte donnée et les enregistre.
#
#   pieuvre/outils/promenade.sh [minutes] [dossier d'une carte]      dix, d'ordinaire. La carte est COPIÉE : on peut donner la vraie copie.
#
# Rien ne touche aux réglages ni à la carte de l'utilisateur (outils/mesurer.sh, dont ceci est la suite : il s'arrête, lui, au bout de
# vingt-cinq secondes). Une minute de la DS en prend une dizaine de secondes au Mac.
set -e
cd "$(dirname "$0")/.."
minutes=${1:-10}
make -j2 MESURE=2 PAGE=9 > /dev/null
exec python3 - "$PWD/takotakt-pieuvre-mesure2-page9.nds" "$minutes" "$PWD/build/promenade" "${2:-}" <<'P'
import os, pty, select, shutil, signal, sys, time
rom, minutes, maison, carte = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
reglages = os.path.join(maison, 'Library/Preferences/melonDS')
shutil.rmtree(maison, ignore_errors=True)
os.makedirs(reglages)
copie = os.path.join(maison, 'carte')
shutil.copytree(carte, copie) if carte else os.makedirs(copie)
with open(os.path.join(reglages, 'melonDS.toml'), 'w') as f:
    f.write(f'''LimitFPS = false
AudioSync = false
[Emu]
DirectBoot = true
ExternalBIOSEnable = false
ConsoleType = 0
[JIT]
Enable = false
[DLDI]
Enable = true
ReadOnly = false
FolderSync = true
ImageSize = 1
ImagePath = "{maison}/carte.bin"
FolderPath = "{copie}"

[Instance0]
[Instance0.Audio]
Volume = 0
''')
pid, journal = pty.fork()
if pid == 0:
    os.environ['HOME'] = os.environ['CFFIXED_USER_HOME'] = maison
    os.execv('/Applications/melonDS.app/Contents/MacOS/melonDS', ['melonDS', rom])
fin, reste, fait = time.time() + 60 + 40 * minutes, b'', False
while not fait and time.time() < fin:
    if not select.select([journal], [], [], 0.5)[0]:
        continue
    try:
        reste += os.read(journal, 65536)
    except OSError:
        break
    *lignes, reste = reste.split(b'\n')
    for l in lignes:
        l = l.decode('utf-8', 'replace').rstrip()
        if l.startswith(('Promenade', 'Minute', 'Memoire', 'Mesure')):
            print(l, flush=True)
        fait |= l.startswith(f'Minute {minutes} ')
os.kill(pid, signal.SIGKILL)        # le sien, et lui seul
os.waitpid(pid, 0)
sys.exit(0 if fait else 'Pas fini à temps')
P
