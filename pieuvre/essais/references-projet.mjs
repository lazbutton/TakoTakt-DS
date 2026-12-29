// Les images que l'essai des dessins de la fiche P13 attend (planche_projet.c) : la maquette les dessine elle-même.
//   node references-projet.mjs [--verifier]
// Les disques : la liste du jeu ne lit que les noms, donc la maquette est ici donnée avec des tranches toutes semblables (135 BPM, 5 minutes),
// triées par nom. Les planches d'un choisi qui n'est pas le morceau ouvert ne se comparent pas (la maquette y dit son tempo).
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const [n, d] of [['crayons', 'dessins-neufs'], ['plume', 'dessins-ds'], ['disques', 'dessins-ds']]) await O.charger(n, d);
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));

// --- Les crayons : l'accent, la position (en pas), la pieuvre
const crayons = (nom, accent, actif, p, cachette = 0) => pose(`crayons-${nom}`, 'crayons', { v: [accent, 0, 0, 0], actif, teintes: [O.ROSE, O.LILAS, O.MENTHE, O.AMBRE], t: secondes(p) }, { dossier: 'dessins-neufs', cachette });
crayons('repos', 0, -1, 0, 1); crayons('lilas', 1, 0, 9.5); crayons('menthe', 2, -1, 27, 1); crayons('ambre', 3, -1, 50.25);

// --- La plume : le nom, ce qu'on nomme
const SIGNES = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const plume = (nom, texte, quoi, p, cachette = 0) => {
  const der = texte.at(-1) ?? ' ';
  pose(`plume-${nom}`, 'plume', { v: [Math.max(1, texte.length), Math.max(0, SIGNES.indexOf(der.toUpperCase())), der.toLowerCase() === der ? 1 : 0, quoi], nom: texte, t: secondes(p) }, { dossier: 'dessins-ds', cachette });
};
plume('morceau', 'My song', 0, 0, 1); plume('signes', 'Demo 2', 0, 3); plume('scene', 'Chorus', 1, 6.5); plume('gauche', 'Nuit Blanche', 0, 11, 1); plume('maj', 'BR', 3, 1); plume('lettres', 'fgjpqtyz klm', 2, 5); plume('autres', 'abcdehinoruv', 2, 2); plume('vide', '', 0, 0);

// --- Les disques : le rang choisi, qui est ouvert
const NOMS = ['AFTER RAIN', 'DEMO', 'HANGAR', 'MAGNET', 'NIGHT BUS', 'SLOW TIDE'];
const disques = (nom, noms, v, p, tempo = 135, minutes = 5) => pose(`disques-${nom}`, 'disques', { v: [v, 1, 0, 0], morceaux: noms.map((n) => ({ nom: n, tempo, ton: 'B MAJ', minutes })), ouvert: noms[v], t: secondes(p) }, { dossier: 'dessins-ds' });
disques('seul', ['DEMO'], 0, 1.2, 124, 2); disques('six', NOMS, 2, 1.2); disques('premier', NOMS, 0, 4); disques('dernier', NOMS, 5, 9);

// --- L'autre rangée d'actions (•••) : celle de `projet-suite` dans la maquette, avec IMPORT (S652 : un morceau vient du Mac), les mots resserrés pour lui
planche('projet-suite-import', (E) => ['NEW', 'DEMO', 'IMPORT', 'RENAME', 'DELETE'].forEach((q, k) => O.mot(E, [6, 51, 94, 145, 193][k], 142, q, { z: 1.5, n: O.CLAIR, a: k ? 'c' : 'g' })));
fini();
