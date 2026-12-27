// Les images que l'essai du crayon attend, en plus de celles de `maquette/reference/` : la maquette elle-même dessine des planches de
// lettres, de traits, et l'iris dans plusieurs états. Ce que chacune contient est redit en C dans trait.c : les deux vont ensemble.
//   node references.mjs             les refait dans reference/
//   node references.mjs --verifier  échoue si l'une n'est plus celle de la maquette
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { imageDe } from '../maquette/png.mjs';
import { Ecran } from '../maquette/ecran.js';
import * as O from '../maquette/outils.js';
import { arc, bezier } from '../maquette/dessins/toile.js';
import { fin, petit, petitADroite, finAuCentre, auPlusGrand, bref } from '../maquette/dessins/lettres.js';
import * as P from '../maquette/dessins/poulpe.js';
import { NOTES, secondes } from '../maquette/dessins/musique.js';

const ICI = new URL('.', import.meta.url).pathname, R = `${ICI}reference/`, verifier = process.argv.includes('--verifier'); mkdirSync(R, { recursive: true });
let change = 0, nb = 0;
function planche(nom, f) {
  const E = new Ecran(); f(E); const t = `${R}.essai.png`; imageDe(E).ecrire(t); const neuf = readFileSync(t); unlinkSync(t); nb++;
  if (existsSync(`${R}${nom}.png`) && readFileSync(`${R}${nom}.png`).equals(neuf)) return;
  change++; console.log(verifier ? 'PAS à jour' : 'écrite', nom); if (!verifier) writeFileSync(`${R}${nom}.png`, neuf);
}
const Z = O.Z_DESSIN, vue = (E, x, y, z = Z) => E.vue(z, x, y, [x, y, x + 128 * z, y + 64 * z]);
const poser = (E, x, y, f, z) => { const T = vue(E, x, y, z); f(T); T.finir(); };

// --- Les lettres ---------------------------------------------------------------------------------------------------------
const TOUTES = ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '0123456789+-.,:', "/%#&?!'()><×·∞"];
planche('lettres-interface', (E) => {
  TOUTES.forEach((s, i) => { O.mot(E, 2, 2 + i * 11, s, { z: 1.5, n: [15, 11, 7, 5][i] }); O.mot(E, 2, 48 + i * 13, s, { n: [15, 11, 7, 5][i] }); });
  TOUTES.forEach((s, i) => { O.nombre(E, 2 + (i % 2) * 128, 102 + (i >> 1) * 12, s, { z: 1, n: i % 2 ? 7 : 15 }); });
  ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ', '012345678'].forEach((s, i) => O.nombre(E, 2 + (i % 2) * 128, 128 + (i >> 1) * 21, s.slice(0, 7), { n: i % 2 ? 7 : 15 }));
  O.mot(E, 200, 4, 'MILIEU', { a: 'c', z: 1.5, teinte: O.ROSE, n: 15 }); O.mot(E, 252, 16, 'À DROITE', { a: 'd', teinte: O.AMBRE }); O.barre(E, 200, 32, 'BARRÉ', { a: 'c', z: 1.5, n: 5 }); O.barre(E, 200, 72, 'Rëd', { a: 'c' });
  O.mot(E, 150, 172, 'Piano élec. « Œuf » – ½', { z: 1.5 });
});
planche('lettres-dessin', (E) => {
  poser(E, 4, 2, (T) => { TOUTES.forEach((s, i) => petit(T, 0, i * 6, s, [15, 7, 11, 5][i])); fin(T, 0, 25, 'F#m7', 2, 15); fin(T, 30, 25, 'ABCDEFGHIJ', 2, 6); fin(T, 0, 36, 'KLMNOPQRSTUVW', 2, 15); fin(T, 0, 48, '0123456789', 3, 15); petitADroite(T, 126, 1, 'DROITE', 7); });
  poser(E, 4, 128, (T) => { fin(T, 0, 0, 'REC4', 4, 15); finAuCentre(T, 76, 2, 'MILIEU', 3, 6); auPlusGrand(T, 0, 20, 'Orgue de barbarie', 40, 15, 2); petit(T, 50, 24, bref('Orgue de barbarie', 40), 7); });
});
planche('lettres-tracees', (E) => {
  poser(E, 4, 2, (T) => { fin(T, 0, 0, 'ABCDGQS', 5, 15); fin(T, 0, 23, '0123456', 5, 15); fin(T, 94, 23, '789', 5, 7); });
  poser(E, 4, 98, (T) => { fin(T, 0, 0, 'F#', 6, 15); fin(T, 34, 0, '142', 7, 15); fin(T, 80, 0, '68', 8, 15); fin(T, 0, 34, 'EHJKMNPRTUVWX', 2, 15, 1); });
  poser(E, 4, 170, (T) => { fin(T, 0, 0, 'BPM', 2, 15); petit(T, 30, 0, 'TOUT PETIT', 15); }, 1); poser(E, 100, 168, (T) => { petit(T, 0, 0, 'A UN ET DEMI', 15); fin(T, 60, 0, 'YZ?', 2, 9); }, 1.5);
});

// --- Les traits ----------------------------------------------------------------------------------------------------------
planche('traits-eventail', (E) => {
  // des droites de toutes les pentes, à tous les gris ; puis les mêmes en tirets
  poser(E, 4, 2, (T) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); T.trait([[31 + 6 * c, 31 + 6 * s], [31 + 30 * c, 31 + 30 * s]], 15 - (i % 12)); T.trait([[95 + 6 * c, 31 + 6 * s], [95 + 30 * c, 31 + 30 * s]], 15, { tirets: i % 2 ? [1, 1] : [3, 2, i / 4] }); } });
  poser(E, 4, 130, (T) => { for (let i = 0; i < 8; i++) { T.trait([[2 + i * 5.3, 1], [2 + i * 5.3, 26]], 15 - i); T.trait([[46, 1 + i * 3.4], [70, 1 + i * 3.4]], 15 - i); T.trait([[76, 1 + i * 3.4], [124, 1 + i * 3.4]], 15, { e: 0.5 + i * 0.25 }); } });
});
planche('traits-courbes', (E) => {
  poser(E, 4, 2, (T) => {
    T.rond(20, 20, 18, 15); T.rond(20, 20, 9, 7); T.rond(20, 20, 3, 15); T.trait(arc(62, 20, 20, 10, 0, 1, 0.1), 11); T.trait(arc(62, 20, 8, 8, 0.1, 0.8), 15);
    T.trait(bezier([90, 2], [130, 10], [80, 30], [124, 38]), 15); T.trait([[88, 36], [94, 6], [100, 36], [106, 6], [112, 36]], 15); T.trait([[2, 44], [30, 60], [4, 58]], 15);
    T.trait(Array.from({ length: 90 }, (_, i) => [36 + i, 52 - 8 * Math.sin((i / 30) * 2 * Math.PI)]), 9); T.trait(Array.from({ length: 90 }, (_, i) => [36 + i, 52 + 8 * Math.sin((i / 30) * 2 * Math.PI)]), (u) => 15 - 14 * u);
  });
  poser(E, 4, 128, (T) => {
    for (let i = 0; i < 16; i++) T.pt(3 + i * 4.3, 3 + (i % 3) * 2.2, 15 - i * 0.8); T.carre(80, 5, 2, 15); T.carre(86.3, 5.4, 3, 15); T.carre(94, 5, 6, 9, 3);
    T.trait([[2, 14], [60, 14], [60, 30], [2, 30], [2, 14]], 7); T.trait([[4, 28], [58, 16]], 15); T.cacher(arc(30, 22, 6)); T.rond(30, 22, 6, 15);
    T.fenetre(70, 14, 100, 28); T.rond(85, 14, 13, 15); T.trait([[60, 28], [110, 12]], 11); T.fenetre(); T.rond(118, 22, 7, 5);
  });
});
planche('traits-interface', (E) => {
  O.cadre(E, 4, 4, 60, 40, O.BLANC, { r: 5 }); O.forme(E, 70, 4, 20, 20, O.FOND); O.forme(E, 96, 4, 11, 11, O.BLANC, { r: 1 }); O.forme(E, 112, 4, 40, 12, O.CLAIR, { r: 6, teinte: O.AMBRE });
  [O.ROSE, O.LILAS, O.BLEU, O.AQUA, O.MENTHE, O.AMBRE, null].forEach((teinte, i) => { O.trait(E, [[160, 6 + i * 6], [250, 6 + i * 6]], 15 - i, { teinte }); O.grain(E, 156, 6 + i * 6, 15, 1, teinte); });
  for (let i = 0; i < 6; i++) O.trait(E, [[4, 60.5 + i * 6 + i * 0.2], [120, 60.5 + i * 6 + i * 0.2]], 15, { gras: 0.5 + i * 0.2 });
  O.trait(E, [[130, 60], [250, 60]], O.BLANC, { gras: 0.8, teinte: O.AMBRE, tirets: [3, 3] }); O.trait(E, [[130, 66], [250, 66]], 3, { gras: 0.6, tirets: [1, 2] }); O.trait(E, [[130, 72], [250, 90]], 15, { tirets: [5, 3, 2] });
  O.rond(E, 20, 120, 12, 15); O.rond(E, 50, 120, 5.5, 7); O.rond(E, 66, 120, 2.6, 15); O.trait(E, [[80, 108], [90, 114], [80, 120], [80, 108]], O.CLAIR); O.trait(E, [[108, 108], [102, 114], [108, 120]], O.CLAIR);
  O.trait(E, Array.from({ length: 33 }, (_, i) => [120 + i / 2, 114 - 4.5 * Math.sin((i / 32) * 2 * Math.PI)]), 15); O.trait(E, [[0, 140], [256, 140]], 5); O.trait(E, [[-20, 150], [300, 186]], 11); O.trait(E, [[200, 100], [220, 230]], 11);
  O.vider(E, 100, 145, 40, 40); O.trait(E, [[100, 145], [140, 185]], 15, { coupe: [110, 150, 130, 180], teinte: O.MENTHE });
});

// --- L'iris, dans les états que la page Son lui donne : sans nom ni cartouche, et avec les notes de la Basse pour qu'il respire ----
const I = await O.charger('iris', 'dessins-ds'); void I; NOTES[''] = NOTES.BASS;
const IRIS = { 'repos': [[58, 35, 60, 25], -1, 99], 'ouvert': [[100, 100, 100, 100], -1, 99], 'ferme': [[0, 0, 0, 0], -1, 99], 'resonance': [[82, 78, 20, 0], 1, 99], 'mordant': [[40, 10, 90, 5], 2, 99], 'bruit': [[70, 0, 35, 88], 3, 99], 'note': [[58, 35, 60, 25], 0, 8.5], 'note-tardive': [[30, 60, 0, 40], -1, 13.2] };
for (const [nom, [v, actif, p]] of Object.entries(IRIS)) planche(`iris-${nom}`, (E) => { if (p === 99) { const g = NOTES['']; NOTES[''] = []; O.dessin(E, 'iris', 4, 18, { v, actif, nom: '', piste: '', t: 0 }, { dossier: 'dessins-ds' }); NOTES[''] = g; } else O.dessin(E, 'iris', 4, 18, { v, actif, nom: '', piste: '', t: secondes(p) }, { dossier: 'dessins-ds' }); });

// --- La pieuvre ----------------------------------------------------------------------------------------------------------------
const HUMEURS = ['ouverts', 'clos', 'rire', 'effort', 'etourdi', 'surpris', 'mefiant', 'amour', 'clin', 'lunettes', 'vide'], POSES = ['debout', 'marche', 'saute', 'assise', 'dort', 'pend', 'guette', 'monte'];
planche('poulpe-lignes', (E) => {
  poser(E, 4, 2, (T) => {
    [[2, 0], [3, 0.1], [5, -0.08], [8, 0.04], [11, 0]].reduce((x, [r, rot]) => { const C = { x: x + r + 2, y: 32, r, rot, ex: 1 + rot, ey: 1 - rot }; T.trait(P.tete(C, 30), 15); P.regard(T, C); T.pt(...P.place(C, 0, 20), 9); return x + 2 * r + 4; }, 0);
    T.trait(P.souple([[80, 4], [90, 20], [104, 2], [120, 16], [110, 30]]), 15); T.trait(P.onde([[80, 40], [88, 58], [100, 42], [112, 60], [124, 40]]), 15); T.trait(P.adoucir([[2, 60], [12, 44], [24, 60], [36, 44], [60, 58]], 1.5), 15); T.trait(P.adoucir([[2, 50], [12, 38], [24, 50]], 0.7), 7);
  });
  poser(E, 4, 128, (T) => { const C = { x: 30, y: 27, r: 8 }; P.huitBras(C, [[2, 4], [6, 12], [4, 22], [12, 30], [48, 30], [56, 22], [54, 12], [58, 4]]).forEach((b, i) => T.trait(b, 15 - i)); T.trait(P.tete(C, 30), 15); P.yeux(T, { x: 90, y: 28, r: 11 }, { og: 1, od: 0, du: 1, dv: -1, l: 3, n: 12, ecart: 5 }); T.trait(P.tete({ x: 90, y: 28, r: 11 }, 30), 12); });
});
planche('poulpe-corps', (E) => {
  poser(E, 4, 2, (T) => { P.pieuvre(T, { x: 22, y: 34 }, {}); P.pieuvre(T, { x: 64, y: 34, rot: 0.02 }, { g: { main: [44, 20] }, d: { main: [90, 50], coude: 8, sol: 52 }, humeur: 'rire' }); P.pieuvre(T, { x: 108, y: 34, r: 8, ex: 1.1 }, { g: { pied: 2, hanche: 3 }, d: { main: [124, 12], coude: -4 }, humeur: 'clin', du: 1.5, dv: 1, n: 9 }); });
  poser(E, 4, 128, (T) => { T.trait([[0, 12], [127, 12]], 7); P.nageuse(T, { x: 20, y: 18, r: 7 }, { elan: 0.8, phase: 0.2, long: 24, cache: true }); P.nageuse(T, { x: 60, y: 16, r: 5, rot: 0.22 }, { elan: 0, phase: 0.6, humeur: 'effort' }); P.pieuvre(T, { x: 104, y: 20, r: 9 }, { sol: 29, cache: true, humeur: 'surpris' }); });
});
planche('poulpe-humeurs', (E) => {
  poser(E, 4, 2, (T) => HUMEURS.forEach((h, i) => { const C = { x: 10 + (i % 6) * 21, y: 26 + Math.floor(i / 6) * 32, r: 9, rot: (i % 3) * 0.02 }; T.trait(P.tete(C, 30), 7); P.regard(T, C, h, { du: 0.5, dv: -0.5 }); }));
  poser(E, 4, 128, (T) => HUMEURS.forEach((h, i) => { const C = { x: 6 + i * 11, y: 14, r: 4.5 }; T.trait(P.tete(C, 30), 11); P.regard(T, C, h); P.regard(T, { x: 6 + i * 11, y: 28, r: 2.5 }, h, { n: 9 }); }));
});
planche('poulpe-minis', (E) => {
  poser(E, 4, 2, (T) => { T.trait([[0, 20], [127, 20]], 5); T.trait([[0, 50], [127, 50]], 5); POSES.forEach((pose, i) => { const y = pose === 'pend' ? 4 : 20; P.mini(T, 8 + i * 16, y, { pose }); P.mini(T, 8 + i * 16, y + 30, { pose, temps: 0.5, c: -1, r: 4.2, du: 0.4, dv: -0.3, humeur: i & 1 ? 'clos' : undefined, cache: pose !== 'guette' }); }); });
  poser(E, 4, 128, (T) => { [1.2, 1.8, 2.4, 2.9, 3.2, 3.4, 3.8].forEach((r, i) => { P.mini(T, 6 + i * 11, 14, { r, rot: i * 0.01, temps: i * 0.37, pose: i & 1 ? 'marche' : 'debout' }); P.mini(T, 6 + i * 11, 29, { r, pose: i & 1 ? 'dort' : 'assise', temps: i * 0.7, n: 9 }); }); });
});

console.log(`${nb} planches, ${change} ${verifier ? 'à refaire' : 'écrites'}`); process.exit(verifier && change ? 1 : 0);
