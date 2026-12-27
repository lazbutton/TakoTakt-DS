#!/usr/bin/env python3
# Les deux contrôleurs, dessinés pour les planches de la batterie : les dessins sont ceux d'outils/maquettes_grille_manettes.py.
#   python3 outils/maquettes_batterie/manettes.py      écrit build/maquettes-batterie/manettes-donnees.js
# Les teintes des pads viennent de build/maquettes-batterie/pads.json, écrit par planches.js (node).
import json
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(ICI))
from maquettes_grille_base import K, RACINE          # noqa: E402
from maquettes_grille_manettes import apc_dessin, minilab_dessin   # noqa: E402

SORTIE = os.path.join(RACINE, 'build', 'maquettes-batterie')
pads = json.load(open(os.path.join(SORTIE, 'pads.json')))


def apc(nom, u):
    p = pads[nom]
    d, w, h, z = apc_dessin(u, [[(c[0], c[1]) if c else (None, 1) for c in r] for r in p['pads']], droite=tuple(p['droite']),
                            bas=tuple(p['bas']), faders=p['faders'], tenus=tuple(tuple(t) for t in p.get('tenus', [])),
                            shift=p.get('shift', False))
    return dict(html=d, w=w, h=h, zones=z)


m = pads['minilab']
d, w, h, z = minilab_dessin(m['e'], pads=m['pads'], molettes=m['molettes'], faders=m['faders'], ecran=tuple(m['ecran']),
                            touches=tuple(m['touches']), c=m['c'])
r = dict(pas=apc('pas', 40), jeu=apc('jeu', 21), kits=apc('kits', 21), live=apc('live', 21), minilab=dict(html=d, w=w, h=h, zones=z))
with open(os.path.join(SORTIE, 'manettes-donnees.js'), 'w') as f:
    f.write('const MANETTES = ' + json.dumps(r, ensure_ascii=False) + ';\n')
print('manettes-donnees.js')
