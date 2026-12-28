// Les images que l'essai des dessins de Son › OSC, MORE attend (planche_son.c) : la maquette les dessine elle-même.
//   node references-son.mjs [--verifier]
import { fini, planche } from './planche.mjs';
import * as O from '../maquette/outils.js';
import { secondes } from '../maquette/dessins/musique.js';
const DOSSIERS = { balance: 'dessins-neufs', patineur: 'dessins-ds', spirographe: 'dessins', colline: 'dessins-ds', ampoule: 'dessins-ds' };
for (const [n, d] of Object.entries(DOSSIERS)) await O.charger(n, d);
const pose = (nom, dessin, etat, o = {}) => planche(`son-${dessin}-${nom}`, (E) => O.dessin(E, dessin, 4, 18, etat, { dossier: DOSSIERS[dessin], ...o }));
const quand = (p) => (p === undefined ? {} : { t: secondes(p) });

// --- La balance : OSC 1, OSC 2, SEMI, DETUNE ; mix et largeur sur 127 ; une rangée du panneau dessous ; p : la place en lecture ; elle : la pieuvre
const balance = (nom, v, mix, large, actif, rangee, p, elle = 0) => pose(nom, 'balance', { v, mix: (mix / 127) * 100, large: (large / 127) * 100, actif, ...(rangee ? { noms: rangee[0], dits: rangee[1] } : {}), ...quand(p) }, { cachette: elle });
balance('repos', [0, 1, 12, 8], 44, 0, -1, null, undefined, 1); balance('osc1', [0, 1, 0, 0], 0, 0, 0); balance('osc2', [3, 4, 7, 0], 127, 0, 1, null, undefined, 1); balance('semi', [2, 2, -24, 0], 64, 0, 2);
balance('grave', [1, 3, -12, -50], 100, 0, 3, null, 21.3); balance('aigu', [1, 1, 24, 50], 30, 127, -1, null, 7); balance('dents', [0, 0, 19, 37], 80, 0, 1, null, 100.6); balance('mix', [2, 1, 0, 0], 90, 60, 0, [['MIX', 'WIDTH', 'GLIDE', 'MODE'], ['90', '60', 'OFF', 'POLY']]);
balance('largeur', [2, 1, 0, 0], 64, 100, 1, [['MIX', 'WIDTH', 'GLIDE', 'MODE'], ['64', '100', '120', 'LEGATO']], undefined, 1);

// --- Le patineur : MODE, GLIDE ; le motif de la maquette
const MOTIF = [{ p: 0, n: 78, l: 3, f: 0.95 }, { p: 4, n: 71, l: 2, f: 0.5 }, { p: 7, n: 74, l: 4, f: 0.8 }, { p: 12, n: 68, l: 3, f: 1 }];     // (celui du dessin, ses durées en pas entiers)
const patineur = (nom, mode, ms, dit, actif, p) => pose(nom, 'patineur', { v: [mode, ms, 100, 0], dit, actif, ...quand(p), notes: MOTIF }, { mots: { 2: '', 3: '' } });
patineur('repos', 2, 480, '40', 1); patineur('sans', 2, 0, 'OFF', 1); patineur('mono', 1, 240, '20', 0, 10.5); patineur('accord', 0, 600, '60', -1, 13.2); patineur('long', 1, 1524, '2.0S', 1, 4.3);
patineur('note', 2, 720, '80', 0, 12.4);

// --- Le spirographe : OSC 1, UNISON, SPREAD, SUB
const spirographe = (nom, v, actif, p) => pose(nom, 'spirographe', { v, actif, ...quand(p) }, { mots: { 2: 'SPREAD' } });
spirographe('repos', [1, 4, 30, 60], -1); spirographe('scie', [0, 3, 50, 0], 2, 11); spirographe('triangle', [2, 4, 50, 100], 3, 21.5); spirographe('sinus', [3, 4, 20, 30], 1, 3.2); spirographe('bruit', [4, 2, 10, 0], -1, 14); spirographe('seule', [3, 1, 20, 0], 1);

// --- La colline : les bits, la fréquence, la dose ; force : le niveau de la piste
const colline = (nom, dose, force) => pose(nom, 'colline', { v: [dose ? Math.round(8 - (dose / 127) * 7) : 16, dose ? Math.round(24000 / (1 + dose / 14)) : 48000, 0, 100], dose, actif: 0, ...(force === undefined ? {} : { force }) });
colline('repos', 74); colline('ronde', 0); colline('peu', 12); colline('tiers', 40); colline('toute', 127); colline('muette', 74, 0);

// --- L'ampoule : la sorte, DRIVE ; force : le niveau de la piste
const ampoule = (nom, sorte, dose, actif, force) => pose(nom, 'ampoule', { v: [[1, 3, 0][sorte], (dose / 127) * 24, 0, 80], dit: ['SOFT', 'HARD', 'FOLD'][sorte], dose, actif, ...(force === undefined ? {} : { force }) });
ampoule('repos', 2, 80, 0); ampoule('douce', 0, 127, 0); ampoule('dure', 1, 60, 0, 0.5); ampoule('eteinte', 0, 0, 0, 0); ampoule('libre', 1, 127, -1, 1);
fini();
