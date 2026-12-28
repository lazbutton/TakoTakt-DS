// Les images que l'essai des dessins de la fiche P22 attend (planche_sons.c) : la maquette les dessine elle-même.
//   node references-sons.mjs [--verifier]
// Le ciel : le jeu n'a ni variation ni volume par son (la maquette y est donnée à 0 dB) ; ses familles n'ont pas le même nombre de
// sons que celles de la maquette, on lui donne les siennes.
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const n of ['ciel', 'cactus']) await O.charger(n, 'dessins-ds');
await O.charger('joue-piano', 'dessins');
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));

// --- Le ciel : la figure, le rang, combien, la position (en pas), la pieuvre
const ciel = (nom, son, figure, rang, combien, p, cachette = 0, famille) => {
  const sons = Array(9).fill(12); sons[figure] = combien;
  pose(`ciel-${nom}`, 'ciel', { v: [figure, rang, 0, 0], nom: son.toUpperCase(), famille, piste: 'CHORDS', sons, t: secondes(p) }, { dossier: 'dessins-ds', cachette });
};
ciel('nappes', 'Pad chaud', 0, 0, 11, 2.8, 1); ciel('basses', 'Sub glisse', 1, 5, 11, 7); ciel('claviers', 'Orgue', 2, 11, 12, 10, 1); ciel('solos', '8 bits', 3, 12, 13, 12);
ciel('cloches', 'Bol', 4, 5, 6, 17, 1); ciel('percus', 'Cloche vache', 5, 7, 8, 25, 1); ciel('bruits', 'Pluie fine', 6, 1, 4, 33); ciel('carte', 'AURORA', 3, 0, 8, 3, 1, 'CARD');
ciel('textures', 'Long ah', 7, 3, 12, 5, 1); ciel('voix', 'Voix', 8, 2, 10, 1, 1);

// --- Le cactus : les mots, la position (en pas) ; sans position, à l'arrêt
const cactus = (nom, mots, p) => pose(`cactus-${nom}`, 'cactus', { mots, ...(p === undefined ? {} : { t: secondes(p) }) }, { dossier: 'dessins-ds' });
cactus('vide', ['NO SOUND', 'MAKE ONE IN THE LAB']); cactus('absente', ['NO CARD', 'PUT IT BACK'], 44); cactus('boule', ['NO SOUND', 'MAKE ONE IN THE LAB'], 70); cactus('bord', ['NO SOUND', 'MAKE ONE IN THE LAB'], 60);

// --- Le piano : les notes (la note, la durée en pas, la force), la position (en pas)
const piano = (nom, notes, p, l, f) => pose(`piano-${nom}`, 'joue-piano', { piste: 'CHORDS', son: 'FLUTE', notes: notes.map((n) => ({ p: 0, n, l, f })), t: secondes(p) }, { dossier: 'dessins' });
piano('tenue', [50], 0.4667, 16, 0.9); piano('repos', [66, 69], 9, 1, 0.4); piano('accord', [57, 61, 64, 69], 0.3, 16, 0.8); piano('noires', [61, 70], 5, 16, 0.9); piano('coup', [62, 65], 0, 16, 1);
fini();
