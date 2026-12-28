// Les images que l'essai de la grande roue attend (planche_jouer.c) : la maquette les dessine elle-même. Elle ne fait attendre une scène
// qu'en blanc ; l'essai compare alors la roue seule, l'ambre rendu au blanc.
//   node references-jouer.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
await O.charger('roue', 'dessins-ds');
const SET = ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS', 'OUTRO'], HUIT = [...SET, 'TEK', 'SOLO'];
const roue = (nom, noms, joue, suit, quand, mesures, fait, attend, p, cachette = 0) => planche(`roue-${nom}`, (E) => O.dessin(E, 'roue', 4, 18, { v: [suit, quand, mesures, -50], noms, joue, fait, attend, t: secondes(p) }, { dossier: 'dessins-ds', cachette }));
roue('repos', SET, 0, 1, 0, 8, 0, false, 0, 1); roue('joue', SET, 2, 3, 1, 16, 9.3, false, 1.2); roue('huit', HUIT, 6, 7, 2, 4, 1.5, false, 0.4); roue('longue', HUIT, 7, 0, 2, 64, 40.6, false, 2.4); roue('deux', SET.slice(0, 2), 1, 0, 0, 1, 0, false, 0, 1);
// une scène demandée : elle part à la mesure, aux quatre mesures, à la fin ; plus loin que la suivante ; la même, encore
roue('mesure', SET, 1, 2, 0, 16, 5.6, true, 0); roue('quatre', SET, 2, 3, 1, 16, 9.3, true, 0); roue('fin', HUIT, 3, 4, 2, 8, 7.4, true, 0); roue('loin', SET, 1, 5, 0, 16, 3.8, true, 0); roue('encore', SET, 2, 2, 0, 8, 2.5, true, 0);
fini();
