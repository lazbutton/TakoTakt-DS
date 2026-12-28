// La planche des dessins neufs : chacun à la taille qu'il a sur l'écran du haut de la DS (256 × 128), agrandi deux fois,
// son rôle au-dessus.   node planche-neufs.mjs  →  images/_neufs.png
import { Ecran } from './ecran.js';
import { Image, imageDe } from './png.mjs';
import { mot } from './outils.js';
import { AMBRE, LILAS, MENTHE, ROSE } from './outils.js';

const ICI = new URL('.', import.meta.url).pathname;
const LISTE = [
  ['tulipes', 'dessins-neufs', 'STEPS · THE CHORD TRACK', {}, true],
  ['poteau', 'dessins-neufs', 'CHORDS · WHAT OFTEN COMES NEXT', { accord: 'BMAJ7', degre: 'I', suites: [['E', 'IV'], ['F#', 'V'], ['G#m', 'VI']], vient: 1 }, true],
  ['balance', 'dessins-neufs', 'SOUND · OSC', { v: [3, 2, 12, 0], mix: 30 }, false],
  ['montagnes', 'dessins-ds', 'SOUND · ENV, BOTH ENVELOPES', { v: [38, 160, 87, 78], autre: [18, 600, 40, 300] }, false],
  ['coquillages', 'dessins-neufs', 'SETUP · NETWORKS', {}, false],
  ['crayons', 'dessins-neufs', 'SETUP · SCREEN, THE ACCENT', { v: [2, 0, 0, 0], teintes: [ROSE, LILAS, MENTHE, AMBRE] }, false],
  ['canetons', 'dessins-neufs', 'SETUP · GROUP', { role: 'FOLLOW', nb: 3 }, true],
  ['tenus', 'dessins-neufs', 'LIVE · HOLD', { v: [100, 0, 100, 0], xy: [0.4, 0.7] }, false],
];
const COLS = 2, M = 10, HT = 16, L = COLS * (256 + M) + M, H = Math.ceil(LISTE.length / COLS) * (128 + HT + M) + M, E = new Ecran(L, H);
for (const [i, [nom, dossier, titre, etat, elle]] of LISTE.entries()) {
  const D = await import(`./${dossier}/${nom}.js`), x = M + (i % COLS) * (256 + M), y = M + Math.floor(i / COLS) * (128 + HT + M), e = { actif: -1, ...D.FICHE.repos, ...etat }, t = e.t ?? 0;
  mot(E, x + 2, y + 2, titre, { n: 7, z: 1.5 });
  const T = E.vue(2, x, y + HT, [x, y + HT, x + 256, y + HT + 128]); D.dessiner(T, e, t); if (elle) { T.fenetre(); D.cachette?.(T, { ...e, ...(D.FICHE.calme ?? {}), ...etat }, t, 1); } T.finir();
  // le bord de l'écran, à peine
  const B = E.vue(1, 0, 0); B.trait([[x - 1, y + HT - 1], [x + 256, y + HT - 1], [x + 256, y + HT + 128], [x - 1, y + HT + 128], [x - 1, y + HT - 1]], 2); B.finir();
}
const I = new Image(L * 2, H * 2, [0, 0, 0]); I.poser(imageDe(E), 0, 0, 2); I.ecrire(`${ICI}images/_neufs.png`); console.log('images/_neufs.png', L * 2, '×', H * 2);
