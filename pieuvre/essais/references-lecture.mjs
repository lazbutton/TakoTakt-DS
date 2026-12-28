// Les images que l'essai des dessins de Réglages › Lecture, Pistes attend (planche_lecture.c) : la maquette les dessine elle-même.
//   node references-lecture.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const [n, d] of [['metronome', 'dessins'], ['coucou', 'dessins'], ['ricochets', 'dessins-ds'], ['pieuvre-noeud', 'dessins'], ['vue-chef', 'dessins']]) await O.charger(n, d);
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));
const quand = (p, tempo) => (p === undefined ? {} : { t: secondes(p, tempo) });

// --- Le métronome : TEMPO, SWING, la tonique, le mode ; p : la place en lecture
const metronome = (nom, v, actif, p) => pose(`lecture-metronome-${nom}`, 'metronome', { v, actif, ...quand(p, v[0]) });
metronome('repos', [124, 51, 11, 0], -1); metronome('tempo', [200, 50, 2, 1], 0); metronome('swing', [90, 70, 6, 3], 1); metronome('lent', [40, 50, 0, 2], -1); metronome('vite', [240, 75, 10, 6], -1); metronome('joue', [124, 62, 4, 5], 0, 13.2); metronome('joue-droit', [156, 50, 3, 4], 1, 7.9);

// --- La pendule : CLOCK, SEND, SEND qui fait OUT ; une horloge qui arrive ou non ; p : la place en lecture
const coucou = (nom, ext, send, actif, recue, p) => pose(`lecture-coucou-${nom}`, 'coucou', { v: [ext, send, 0, send], actif, recue, ...quand(p) });
coucou('int', 0, 1, 0, false); coucou('envoi-coupe', 0, 0, 1, false); coucou('ext-recue', 1, 1, 0, true, 3.1); coucou('ext-rien', 1, 0, 0, false, 9.4); coucou('oiseau', 0, 1, 0, false, 0.6); coucou('oiseau-chante', 0, 1, -1, false, 2.4); coucou('oiseau-rentre', 0, 0, -1, false, 5.6); coucou('joue', 0, 1, -1, false, 12);

// --- Le galet : le temps (ms), RETURN, LEVEL ; age : depuis la dernière note, en pas (sans lui : l'instant de repos)
const ricochets = (nom, ms, retour, part, mot, actif, age) => pose(`lecture-ricochets-${nom}`, 'ricochets', { v: [ms, retour, 0, part], mot, actif, ...(age === undefined ? {} : { age }) }, { dossier: 'dessins-ds', mots: { 1: 'RETURN', 2: '', 3: 'LEVEL' } });
ricochets('repos', 726, 50, 70, '6/16', 0); ricochets('court', 121, 40, 60, '1/16', 1); ricochets('long', 1935, 30, 70, '16/16', 3); ricochets('joue', 726, 50, 70, '6/16', -1, 9); ricochets('joue-2', 363, 48, 25, '3/16', -1, 4.5); ricochets('sans-retour', 484, 0, 70, '4/16', -1, 1.5);

// --- La pieuvre nouée : la charge
for (const c of [0, 62, 85, 90, 95, 100]) pose(`lecture-noeud-${c}`, 'pieuvre-noeud', { charge: c });

// --- La cheffe d'orchestre : les cinq pistes qu'on entend
const chef = (nom, jouent) => pose(`lecture-chef-${nom}`, 'vue-chef', { nb: 5, jouent, energie: 0.2 });
chef('tous', [1, 1, 1, 1, 1]); chef('sans-basse', [1, 0, 1, 1, 1]); chef('sans-batterie', [1, 1, 1, 1, 0]); chef('deux', [1, 0, 0, 1, 1]);
fini();
