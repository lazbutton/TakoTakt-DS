#!/usr/bin/env python3
"""TakoTakt Atelier : les octets que le banc du téléphone porte en lui (donnees.h). Appelé par CMakeLists.txt :
donnees.py <la racine de mac/> <le .cpp à écrire>. Les sons sont ceux que nomme morceaux.cpp : un essai le vérifie."""
import re
import sys
from pathlib import Path

mac, vers = Path(sys.argv[1]), Path(sys.argv[2])
morceaux = (Path(__file__).parent / 'morceaux.cpp').read_text()
noms = sorted(set(re.findall(r'poser_(?:le_son|un_kit)\(p, \d+, "([a-z_/]+)"', morceaux)))
fichiers = [('demo.sds', mac / 'contrats/vecteurs/import/demo.sds'), ('essai.son', mac / 'contrats/vecteurs/import/essai.son')] + [(n, mac / f'sons/{n}.json') for n in noms]

lignes = ['// Fabriqué par src/embarque/donnees.py : ne pas modifier à la main.', '#include "embarque/donnees.h"', '',
          '#include <array>', '', 'namespace atelier::embarque {', '', 'namespace {', '']
for k, (_, chemin) in enumerate(fichiers):
    octets = chemin.read_bytes()
    lignes.append(f'constexpr std::array<std::uint8_t, {len(octets)}> O{k} = {{{",".join(map(str, octets))}}};')
lignes += ['', f'constexpr std::array<Donnee, {len(fichiers)}> TOUTES = {{{{']
lignes += [f'    {{"{nom}", O{k}}},' for k, (nom, _) in enumerate(fichiers)]
lignes += ['}};', '', '}  // namespace', '', 'const std::span<const Donnee> DONNEES = TOUTES;', '', '}  // namespace atelier::embarque', '']
vers.write_text('\n'.join(lignes))
