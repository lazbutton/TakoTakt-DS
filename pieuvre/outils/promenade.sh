#!/bin/bash
# La ROM se promène seule sur toutes ses pages en jouant (make MESURE=2 PAGE=9), dans un melonDS à part, le temps qu'on veut, en minutes
# de la DS ; elle ouvre l'un après l'autre les projets de la carte donnée et les enregistre.
#
#   pieuvre/outils/promenade.sh [minutes] [dossier d'une carte]      dix, d'ordinaire. La carte est COPIÉE : on peut donner la vraie copie.
#
# Il rend, page par page, ce que coûte son arrivée (la première image du haut, celle du bas, au pire, en ms, le son ôté) et la plus longue
# image d'après ; puis les pointes (les demi-secondes à 78 pour cent ou plus), rangées par passage d'une page à l'autre. Tout le journal :
# build/promenade/journal.txt. SEUIL=80 : les pointes à partir de 80.
#
# Rien ne touche aux réglages ni à la carte de l'utilisateur (outils/mesurer.sh, dont ceci est la suite : il s'arrête, lui, au bout de
# vingt-cinq secondes). Une minute de la DS en prend une dizaine de secondes au Mac.
set -e
cd "$(dirname "$0")/.."
minutes=${1:-10}
make -j2 MESURE=2 PAGE=9 > /dev/null
exec python3 - "$PWD/takotakt-pieuvre-mesure2-page9.nds" "$minutes" "$PWD/build/promenade" "${2:-}" <<'P'
import os, pty, re, select, shutil, signal, sys, time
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
pages, pointes, ordre, seuil = {}, {}, [], int(os.environ.get('SEUIL', 78))
tout = open(os.path.join(maison, 'journal.txt'), 'w')
def lire(l):
    if m := re.match(r'Etape : (.*) ; haut (\d+), bas (\d+) ; ensuite (\d+), (\d+) ; en tout (\d+)', l):
        v = [int(x) / 1000 for x in m.groups()[1:]]
        if m[1] not in pages:
            ordre.append(m[1])
            pages[m[1]] = v
        pages[m[1]] = [max(a, b) for a, b in zip(pages[m[1]], v)]
    elif m := re.match(r'Pointe : (\d+) \(son (\d+), ecran (\d+)\) ; (.*)', l):
        if int(m[1]) >= seuil:
            pointes.setdefault(m[4], []).append(tuple(int(x) for x in m.groups()[:3]))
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
        tout.write(l + '\n')
        lire(l)
        if l.startswith(('Promenade', 'Minute', 'Memoire', 'Mesure')):
            print(l, flush=True)
        fait |= l.startswith(f'Minute {minutes} ')
os.kill(pid, signal.SIGKILL)        # le sien, et lui seul
os.waitpid(pid, 0)
tout.close()
print(f"\n{'Page (ms, au pire)':28}{'haut':>7}{'bas':>7}{'ensuite':>9}{'':>7}{'en tout':>9}")
for n in ordre:
    print(f'{n:28}' + ''.join(f'{v:{l}.1f}' for v, l in zip(pages[n], (7, 7, 9, 7, 9))))
print(f'\nPointes a {seuil} ou plus : ' + str(sum(len(v) for v in pointes.values())))
for n, v in sorted(pointes.items(), key=lambda x: (-max(x[1])[0], -len(x[1]))):
    t, s, e = max(v)
    print(f'  {t} (son {s}, ecran {e}), {len(v)} fois : {n}')
sys.exit(0 if fait else 'Pas fini à temps')
P
