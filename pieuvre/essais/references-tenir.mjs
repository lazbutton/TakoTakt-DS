// Les images que l'essai du ruban et du kaléidoscope attend (planche_tenir.c) : la maquette les dessine elle-même.
//   node references-tenir.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
await O.charger('tenus', 'dessins-neufs'); await O.charger('kaleidoscope', 'dessins-ds');
const tenus = (nom, v, xy, p, cachette = 0) => planche(`tenus-${nom}`, (E) => O.dessin(E, 'tenus', 4, 18, { v: v.map((q) => q * 100), xy, t: secondes(p) }, { dossier: 'dessins-neufs', cachette }));
tenus('repos', [0, 0, 0, 0], [0, 0], 0.3, 1); tenus('filtre', [1, 0, 0, 0], [0.5, 0.7], 6.6); tenus('sombre', [1, 0, 0, 0], [-1, -1], 21.4); tenus('coupure', [0, 1, 0, 0], [0, 0], 4.2);
tenus('roulement', [0, 0, 1, 0], [0, 0], 9.7); tenus('echo', [0, 0, 0, 1], [0, 0], 13.1); tenus('tout', [1, 1, 1, 1], [-0.7, -0.6], 7.5); tenus('dort', [0, 1, 1, 0], [0, 0], 2.8, 1);
const table = (nom, place, piste, p) => planche(`kaleidoscope-${nom}`, (E) => O.dessin(E, 'kaleidoscope', 4, 18, { v: [2, place, 0, 0], actif: 1, piste, t: secondes(p) }, { dossier: 'dessins-ds' }));
table('milieu', 50, 'CHORDS', 3.5); table('debut', 0, 'BASS', 0.2); table('fin', 100, 'MELODY', 9); table('demo', 78, 'ARP', 87);
fini();
