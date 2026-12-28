// Les images que l'essai des dessins de Son › batterie, samples, nuage attend (planche_futs.c) : la maquette les dessine elle-même.
//   node references-futs.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
for (const [n, d] of [['goutte', 'dessins'], ['ciseaux', 'dessins-ds']]) await O.charger(n, d);
const pose = (nom, dessin, etat, o) => planche(nom, (E) => O.dessin(E, dessin, 4, 18, etat, o));

// --- La goutte : TUNE, TONE, DECAY, LEVEL, le fût ; p : la place en lecture (ses coups : ceux du morceau de la maquette)
const goutte = (nom, v, actif, fut, p) => pose(`futs-goutte-${nom}`, 'goutte', { v, actif, fut, t: secondes(p) }, { mots: { 2: 'DECAY', 3: 'LEVEL' } });
goutte('kick', [0, 50, 55, 40], -1, 0, 13.1); goutte('charley', [15, 31, 9, 63], -1, 2, 13.1); goutte('caisse', [-6, 80, 40, 100], -1, 1, 13.1);
goutte('decline', [0, 50, 90, 40], 2, 0, 13.1); goutte('timbre', [10, 100, 70, 20], 1, 0, 9); goutte('grave', [-24, 0, 0, 0], 0, 0, 12.8); goutte('plein', [-24, 100, 100, 100], -1, 0, 12.9);
goutte('coup', [4, 62, 55, 70], -1, 0, 8.15); goutte('tombe', [-10, 40, 30, 50], 3, 0, 15.6); goutte('retombe', [8, 25, 100, 80], -1, 0, 14.5);

// --- Les ciseaux : la première coupe, la seconde, le sens, la hauteur ; la rangée de réglages ; où en est la lecture (0 à 1, rien : l'instant de repos)
const CRETES = Array.from({ length: 56 }, (_, i) => Math.round(14 * Math.min(1, 0.15 + i / 7) * (0.62 + 0.38 * Math.sin(i * 1.3) * Math.sin(i * 0.37))) / 14);
const SON = [['SAMPLE', 'ZONES', 'SEMI', 'DETUNE'], ['AURORA', '4', '+7', '-12']], BOUCLE = [['START', 'LOOP', 'GLIDE', 'MODE'], ['LOOP', '4.0S', 'OFF', 'POLY']], FUT = [['VOLUME', 'ECHO', 'CHOKE', 'SAMPLE'], ['127', '10', 'OFF', 'KICK']];
const ciseaux = (nom, [debut, fin, sens], actif, [noms, dits], lecture) => pose(`futs-ciseaux-${nom}`, 'ciseaux', { v: [debut, fin, sens, 85], actif, forme: CRETES, noms, dits, ...(lecture === undefined ? {} : { lecture }) }, { dossier: 'dessins-ds' });
ciseaux('entier', [0, 100, 0], -1, SON); ciseaux('boucle', [34, 100, 0], 0, BOUCLE); ciseaux('fut', [0, 100, 0], 0, FUT, 0.12); ciseaux('muet', [0, 100, 0], 2, FUT, -1);
ciseaux('fenetre', [22, 71, 0], -1, BOUCLE, 0.8); ciseaux('envers', [10, 90, 1], 3, SON, 0.4); ciseaux('serre', [60, 68, 0], 1, BOUCLE, 0.5); ciseaux('fin', [92, 100, 0], -1, BOUCLE, 0.2);
fini();
