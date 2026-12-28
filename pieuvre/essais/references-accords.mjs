// Les images que l'essai des dessins de la page Accords attend (planche_accords.c) : la maquette les dessine elle-même.
//   node references-accords.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const [n, d] of [['flute', 'dessins'], ['poteau', 'dessins-neufs']]) await O.charger(n, d);
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));

// --- La flûte : [rang, fondamentale, sorte, renversement], la suite, les coups [pas, force]
const COUPS = [[0, 1], [6, 0.6], [10, 0.8]];
const flute = (nom, v, actif, p, suite = [v.slice(1)], coups = COUPS) => pose(`flute-${nom}`, 'flute', { v, actif, suite, coups, t: secondes(p) });
flute('repos', [1, 11, 3, 0], -1, 0); flute('souffle', [2, 6, 4, 1], -1, 7.5); flute('racine', [1, 11, 3, 0], 1, 2); flute('sorte', [3, 1, 10, 2], 2, 6); flute('renverse', [16, 4, 4, 2], 3, 11);
flute('muette', [1, 0, 0, 0], -1, 0, [[0, 0, 0]], []); flute('autre', [1, 11, 3, 0], -1, 17, [[11, 3, 0], [6, 1, 1]]); flute('loin', [4, 11, 11, 3], -1, 3);

// --- Le poteau : l'accord, son degré, les suites, celle qui vient
const S = [['E', 'IV'], ['F#', 'V'], ['G#m', 'VI']];
const poteau = (nom, o, p, cachette = 0) => pose(`poteau-${nom}`, 'poteau', { v: [1, 0, 0, 0], actif: -1, ...o, t: secondes(p) }, { dossier: 'dessins-neufs', cachette });
poteau('repos', { accord: 'BMAJ7', degre: 'I', suites: S, vient: -1 }, 2, 1); poteau('vient', { accord: 'G#m7', degre: 'VI', suites: S, vient: 1 }, 4); poteau('bat', { accord: 'C#', degre: 'II', suites: [['F#', 'V'], ['A#DIM', 'VII'], ['B', 'I']], vient: 2 }, 5.5);
poteau('hors', { accord: 'A', degre: '', suites: [['B', 'I'], ['E', 'IV'], ['F#', 'V']], vient: 0 }, 2, 1);
fini();
