#!/bin/bash
# Mesure une ROM dans melonDS sans toucher à l'écran : le banc (make BANC=1)
# ou la démo (make MESURE=1 à 3) écrivent leurs chiffres au journal de
# l'émulateur, que ce script affiche.
#
#   outils/mesurer.sh takotakt-banc.nds
#   outils/mesurer.sh takotakt-mesure2.nds
#   CARTE=<dossier> outils/mesurer.sh …   le contenu de la carte SD (d'ordinaire vide)
#   VITESSE=1 outils/mesurer.sh …         au rythme de la DS (sinon, aussi vite que le Mac)
#   COUPER=<fichier> outils/mesurer.sh …  la DS s'éteint dès que ce fichier existe
#   GARDER=1 outils/mesurer.sh …          la carte de la fois d'avant, telle qu'elle est restée
#
# melonDS est lancé à part, une dizaine de secondes, avec ses réglages à lui
# (build/melonds/) : ceux de l'utilisateur et sa carte ne bougent pas. Les
# chiffres se comptent en temps de la DS : la vitesse du Mac n'y change rien.
set -e
cd "$(dirname "$0")/.."
[ -f "$1" ] || { echo "usage : outils/mesurer.sh <rom.nds> [secondes au plus]" >&2; exit 1; }
exec python3 - "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")" "${2:-110}" "$PWD/build/melonds" \
    "${CARTE:-}" "${VITESSE:-}" <<'P'
import os, pty, select, shutil, signal, sys, time

MELONDS = '/Applications/melonDS.app/Contents/MacOS/melonDS'
# Ce que melonDS dit de lui-même, une fois la ROM lancée
BAVARDAGE = ('Opened', 'Failed', 'remapping', 'PU', 'unknown', 'Resetting', 'done reset')

rom, duree, maison, carte, vitesse = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]
reglages = os.path.join(maison, 'Library/Preferences/melonDS')
if not os.environ.get('GARDER'):
    shutil.rmtree(maison, ignore_errors=True)
os.makedirs(reglages, exist_ok=True)
couper = os.environ.get('COUPER', '')
if not carte:
    carte = os.path.join(maison, 'carte')
    os.makedirs(carte, exist_ok=True)
with open(os.path.join(reglages, 'melonDS.toml'), 'w') as f:
    f.write(f'''LimitFPS = {'true' if vitesse else 'false'}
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
FolderPath = "{os.path.abspath(carte)}"

[Instance0]
[Instance0.Audio]
Volume = 0
''')
# Un terminal à lui : il écrit ainsi son journal ligne à ligne.
pid, journal = pty.fork()
if pid == 0:
    os.environ['HOME'] = os.environ['CFFIXED_USER_HOME'] = maison
    os.execv(MELONDS, ['melonDS', rom])
fin, reste, lancee, fini = time.time() + duree, b'', False, False
voulus, sauts = int(os.environ.get('SAUTS', 0)), 0       # outils/sauts.sh : les démarrages à compter
while not fini and time.time() < fin and not (couper and os.path.exists(couper)):
    if not select.select([journal], [], [], 0.5)[0]:
        continue
    try:
        reste += os.read(journal, 65536)
    except OSError:
        break           # fermé à la main
    *lignes, reste = reste.split(b'\n')
    for l in lignes:
        l = l.decode('utf-8', 'replace').rstrip()
        # Le bavardage de melonDS va dans build/melonds/journal.txt.
        with open(os.path.join(maison, 'journal.txt'), 'a') as f:
            f.write(l + '\n')
        lancee |= l.startswith('Game is now booting')
        if lancee and l and not l.startswith(BAVARDAGE + ('Game is',)):
            print(l, flush=True)
        fini |= l.startswith('Fini')
        sauts += l.startswith(('TakoTakt DS :', 'TakoTakt Lab :'))
        fini |= 0 < voulus <= sauts
os.kill(pid, signal.SIGKILL)
os.waitpid(pid, 0)
if not fini:
    sys.exit(f'Pas fini en {duree:.0f} s : le journal est dans {maison}/journal.txt')
P
