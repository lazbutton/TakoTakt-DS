// Les images que l'essai des dessins de la page Pas attend (pas.c) : la maquette les dessine elle-même, avec des motifs qu'on retrouve en C.
//   node references-pas.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const [n, d] of [['tulipes', 'dessins-neufs'], ['oiseaux', 'dessins'], ['grenouille', 'dessins'], ['vague', 'dessins-ds'], ['escargot', 'dessins']]) await O.charger(n, d);
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));

// --- Les tulipes : p, f (0 à 127), l, c
const T = [[0, 114, 2, 100], [3, 70, 1, 100], [4, 100, 1, 100], [6, 95, 1, 60], [8, 110, 3, 100], [13, 20, 1, 0]].map(([p, f, l, c]) => ({ p, f: f / 127, l, c }));
const tulipes = (nom, v, actif, p, mesure = 1, mesures = 1, cachette = 0) => pose(`tulipes-${nom}`, 'tulipes', { v, actif, coups: T, accord: '', mesure, mesures, t: secondes(p) }, { dossier: 'dessins-neufs', cachette });
tulipes('repos', [9, 110, 3, 100], -1, -1, 1, 1, 1); tulipes('chance', [7, 95, 1, 60], 3, 6.6, 1, 2); tulipes('joue', [1, 114, 2, 100], 1, 19.2, 2, 4); tulipes('vide', [12, 60, 1, 100], 2, 8.3);

// --- Les oiseaux : p, n, l, f (0 à 127)
const GAMME = [11, 1, 3, 4, 6, 8, 10], N = [[0, 94, 1, 100], [2, 90, 3, 60], [5, 88, 1, 25], [6, 93, 2, 127], [9, 92, 1, 80], [12, 85, 4, 90], [15, 95, 1, 45]], L = [[0, 47, 2, 100], [4, 78, 1, 100], [10, 60, 1, 60]];
const oiseaux = (nom, M, v, actif, p, mesure = 1, mesures = 1, cachette = 0) => pose(`oiseaux-${nom}`, 'oiseaux', { v, actif, notes: M.map(([q, n, l, f]) => ({ p: q, n, l, f: f / 127 })), rang: M.findIndex(([q]) => q === v[0] - 1), mesure, mesures, gamme: GAMME.slice().sort((a, b) => a - b), t: secondes(p) }, { cachette });
oiseaux('repos', N, [7, 93, 2, 127], -1, 0); oiseaux('joue', N, [13, 85, 4, 90], 2, 25.4, 2, 4); oiseaux('note', N, [10, 92, 1, 80], 1, 2.5); oiseaux('loin', L, [5, 78, 1, 100], -1, 0, 1, 1, 1); oiseaux('vide', L, [8, 47, 1, 100], 3, 10.3);

// la Basse de la démo, telle que la page la montre (`pas-basse`), la gamme dans l'ordre
oiseaux('demo-basse', [[0, 51, 1, 100], ...[2, 3, 4, 5, 6, 8, 10, 11, 12, 14, 15].map((p) => [p, 47, 1, { 3: 27, 5: 20, 11: 41, 15: 23 }[p] ?? 100])], [3, 47, 1, 100], -1, 0);

// --- La grenouille : ORDER, RANGE, combien de notes, où en est l'arpège
const grenouille = (nom, v, actif, notes, p) => pose(`grenouille-${nom}`, 'grenouille', { v: [...v, 3, 0], actif, tenues: Array.from({ length: notes }, (_, i) => 60 + 3 * i), t: secondes(p) }, { mots: { 3: 'HUMAN' } });
grenouille('repos', [0, 2], -1, 4, 3.5); grenouille('bas', [1, 3], 0, 3, 6.2); grenouille('retour', [2, 2], 1, 5, 13.9); grenouille('hasard', [3, 3], -1, 5, 3.5); grenouille('trois', [0, 1], -1, 3, 4.1);

// --- La vague : une force par fût et par pas (le neuvième de 127 qu'elle dessine), ses frappes
const FORT = [[[0, 9], [4, 9], [8, 9], [12, 9]], [[4, 7], [7, 3], [12, 9]], [[2, 7], [3, 2], [6, 7], [10, 7], [13, 3], [14, 7]]], FRAPPES = { '0-12': 2, '1-7': 3, '2-14': 3, '2-6': 2 };
const motif = FORT.map((F) => Array.from({ length: 16 }, (_, s) => F.find(([q]) => q === s)?.[1] ?? '.').join(''));
const vague = (nom, v, actif, p, mesure = 0, mesures = 1) => pose(`vague-${nom}`, 'vague', { v, actif, motif, rolls: FRAPPES, mesure: [mesure, mesures], noms: ['KICK', 'SNARE', 'HAT'], t: secondes(p) }, { dossier: 'dessins-ds', mots: { 2: 'VEL' } });
vague('repos', [5, 1, 100, 1], -1, 0); vague('joue', [13, 0, 127, 2], 3, 21.4, 1, 4); vague('vide', [10, 2, 60, 1], 2, 15.5); vague('faible', [8, 1, 42, 3], -1, 7);

// --- L'escargot : LENGTH, SWING, OCTAVE
const COUPS = [[0, 2, 127], [3, 1, 76], [6, 2, 100], [8, 2, 127], [11, 1, 90], [14, 2, 115], [17, 1, 60], [20, 4, 100], [31, 1, 127], [40, 3, 90], [63, 1, 100]].map(([p, l, f]) => ({ p, l, f: f / 127 }));
const escargot = (nom, [long, swing, octave], actif, p, cachette = 0) => pose(`escargot-${nom}`, 'escargot', { v: [long, 3, swing, octave], actif, notes: COUPS, t: secondes(p) }, { cachette });
escargot('repos', [16, 51, 0], -1, 40.4, 1); escargot('monte', [48, 58, 2], 3, 13.3); escargot('long', [64, 75, -3], 0, 20.8); escargot('court', [4, 50, 1], 2, 2.2); escargot('cache', [32, 50, -2], -1, 40.4, 1);
fini();
