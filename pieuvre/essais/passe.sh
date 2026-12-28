#!/bin/bash
# La passe : chaque planche de la maquette à côté du même écran de la ROM (à gauche la maquette, à droite la ROM), dix-huit par image, les moins
# comparées par l'essai d'abord : captures/passe/planche-….png. À regarder ; ./commun dit déjà ce qui se compare tout seul.
#
#   essais/passe.sh [part]      celles dont moins de `part` pour cent est comparé (100 : toutes)
set -e
cd "$(dirname "$0")"
part=${1:-60}
make commun > /dev/null 2>&1
rm -rf captures/passe && mkdir -p captures/passe
PASSE=1 COUVERTURE=1 ./commun > captures/passe/journal.txt
python3 - "$part" <<'P'
import os, re, subprocess, sys
part, M, R = int(sys.argv[1]), '../maquette/reference/', 'captures/passe/'
L = sorted((int(m[1]), m[2]) for m in re.findall(r'^( +)(\d+) %  (\S+)$', open(R + 'journal.txt').read(), re.M))
sans = [n for p, n in L if not os.path.exists(R + n)]
L = [n for p, n in L if p < part and os.path.exists(R + n)]
for i in range(0, len(L), 18):
    lot, a, f, places = L[i:i + 18], [], '', []
    for k, n in enumerate(lot):
        for c, d in enumerate((M, R)):
            a += ['-i', d + n]; j = 2 * k + c
            f += f'[{j}:v]pad=260:{196}:{2}:{2}:color={"0x7a5a20" if c == 0 else "0x204a5a"}[v{j}];'
            places.append(f'{(k % 3) * 532 + c * 262}_{k // 3 * 202}')
    f += ''.join(f'[v{j}]' for j in range(2 * len(lot))) + f'xstack=inputs={2 * len(lot)}:layout={"|".join(places)}:fill=0x404040'
    sortie = f'{R}planche-{i // 18 + 1}.png'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *a, '-filter_complex', f, '-frames:v', '1', sortie], check=True)
    print(sortie, ':', ', '.join(x[:-4] for x in lot))
print('jamais amenées par commun (les moments ont leur essai, ./moments) :', ', '.join(x[:-4] for x in sans))
P
