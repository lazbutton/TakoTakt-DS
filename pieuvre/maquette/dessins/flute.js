// LES ACCORDS : une flûte de Pan. Un tuyau par demi-ton, du do grave à gauche, chacun plus court que le précédent d'après
// la vraie loi (la moitié à l'octave). Ceux de l'accord sont blancs, et soufflent quand il joue ; renverser l'accord fait
// passer son plus grave une octave plus haut, à droite. Le nom tient dans la place que laissent les tuyaux courts.
import { borne, grille, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { NOTES, pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const NOTES_12 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Les sortes : le mot de l'app, ce qui suit la fondamentale en grand, le reste en plus petit, les demi-tons. */
const SORTES = [
  ['MAJ', '', 'MAJ', [0, 4, 7]], ['MIN', 'm', '', [0, 3, 7]], ['7', '', '7', [0, 4, 7, 10]], ['MAJ7', '', 'MAJ7', [0, 4, 7, 11]], ['MIN7', 'm', '7', [0, 3, 7, 10]], ['DIM', '', 'DIM', [0, 3, 6]],
  ['AUG', '', 'AUG', [0, 4, 8]], ['SUS2', '', 'SUS2', [0, 2, 7]], ['SUS4', '', 'SUS4', [0, 5, 7]], ['6', '', '6', [0, 4, 7, 9]], ['ADD9', '', 'ADD9', [0, 4, 7, 14]], ['9', '', '9', [0, 4, 7, 10, 14]],
];
export const FICHE = {
  titre: 'STEPS · CHORDS', figure: 'une flûte de Pan',
  molettes: [
    { nom: 'CHORD', de: 1, a: 16, app: 'l’accord choisi dans la suite', clic: 'en ajoute un après ; tenu, le retire' },
    { nom: 'ROOT', choix: NOTES_12, app: 'accord.fondamentale', clic: 'le fait entendre' },
    { nom: 'TYPE', choix: SORTES.map((s) => s[0]), app: 'accord.sorte', clic: 'majeur, mineur' },
    { nom: 'INVERSION', de: 0, a: 3, app: 'accord.renversement', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'suite', quoi: 'les accords de la suite : [fondamentale 0 à 11, sorte, renversement], un par mesure', quand: 'quand la suite change' },
    { cle: 'coups', quoi: 'les pas où l’accord est frappé dans la mesure, et leur force', quand: 'quand le motif change' },
    { cle: 't', quoi: 'la position dans la suite', quand: 'message position' },
  ],
  repos: { v: [1, 6, 4, 1], suite: [[6, 4, 1], [2, 3, 0], [9, 0, 0], [4, 0, 1]], coups: NOTES.CHORDS.map(({ p, f }) => [p, f]), t: secondes(2) },
  tourne: { actif: 3, v: [1, 6, 4, 2], t: secondes(8) },
  boucle: 64,
};
const X0 = 2, PAS = 4, TUYAUX = 31, BORD = 9, LONG = 34;
const long = (k) => grille(LONG * 2 ** (-k / 12)), tuyaux = (fond, sorte, inv) => SORTES[sorte][3].map((d, i) => fond + d + (i < inv ? 12 : 0));

export function dessiner(T, { v, actif, suite, coups }, t) {
  const [rang, fond, sorte, inv] = v, libre = actif < 0, p = pas(t), ici = Math.floor(p / 16) % suite.length, m = p % 16;
  const choisi = tuyaux(fond, sorte, inv), joues = ici === rang - 1 ? choisi : tuyaux(...suite[ici]);
  let age = 99, force = 0; for (const [q, f] of coups) { const a = (m - q + 16) % 16; if (a < age) { age = a; force = f; } }
  const souffle = force * Math.exp(-age * 0.28);

  // les tuyaux, et la ligature
  const corps = libre ? 4 : 3;
  T.trait([[X0, BORD + 3], [X0 + TUYAUX * PAS, BORD + 3]], corps);
  for (let k = 0; k <= TUYAUX; k++) { const x = X0 + k * PAS, b = BORD + long(Math.max(0, k - 1)); T.trait([[x, BORD], [x, b]], corps); if (k < TUYAUX) T.trait([[x, BORD + long(k)], [x + PAS, BORD + long(k)]], corps); }
  const tuyau = (k, n) => { const x = X0 + k * PAS, b = BORD + long(k); if (T.hd) T.cacher([[x + 0.6, BORD + 2], [x + PAS - 0.6, BORD + 2], [x + PAS - 0.6, BORD + 4], [x + 0.6, BORD + 4]]); else for (let i = 1; i < PAS; i++) T.p[(BORD + 3) * 128 + x + i] = 0; T.trait([[x, BORD], [x, b], [x + PAS, b], [x + PAS, BORD]], n); };
  if (joues !== choisi) for (const k of joues) tuyau(k, mel(corps, 9, borne(souffle * 1.6)));
  choisi.forEach((k, i) => tuyau(k, libre || actif === 0 || actif === 2 || (actif === 1 ? i === 0 : i < inv || !inv) ? 15 : 7));
  // le souffle : il descend dans les tuyaux qui jouent, et en ressort
  for (const k of joues) {
    const x = X0 + k * PAS + 2, b = BORD + long(k) - 2, f = borne(souffle * 1.5);
    if (T.hd) { T.trait([[x, -1], [x, b - 1]], (_, X, y) => f * (y < BORD - 1 ? 15 * (0.35 + Math.max(0, y) / 12) : 11 * (1 - (y - BORD) / (b - BORD + 6))), { tirets: [1.8, 2.2, 1 - age * 3] }); continue; }
    for (let y = 0; y <= b; y++) { const u = (((y + Math.floor(age * 3)) % 4) + 4) % 4; const n = f * (y < BORD - 1 ? 15 * (0.35 + y / 12) : 11 * (1 - (y - BORD) / (b - BORD + 6))); if (u < 2 && n >= 3) T.pt(x, y, n); }
  }

  // le nom de l'accord, à la place des tuyaux courts : la fondamentale sur sa molette, la sorte sur la sienne
  const [, grand, reste] = SORTES[sorte]; let x = 43;
  x += fin(T, x, 34, NOTES_12[fond], 5, grisNombre(actif, 1)) + 4;
  if (grand) x += fin(T, x, 34, grand, 5, grisNombre(actif, 2)) + 4;
  if (reste) fin(T, x, 46, reste, 2, grisNombre(actif, 2));
  finAuCentre(T, 16, 46, String(rang), 2, grisNombre(actif, 0)); finAuCentre(T, 112, 46, String(inv), 2, grisNombre(actif, 3));
  FICHE.molettes.forEach(({ nom }, i) => petitAuCentre(T, 16 + i * 32, 59, i === 3 ? 'INVERT' : nom, grisMot(actif, i)));
}

/** La pieuvre cachée : elle habite un tuyau. Chaque fois que l'accord souffle, il la fait sortir la tête. */
export function cachette(T, { v, suite, coups }, t, vie) {
  if (!vie) return; const m = pas(t) % 16, pris = new Set([...tuyaux(v[1], v[2], v[3]), ...suite.flatMap((q) => tuyaux(...q))]); let age = 99; for (const [q] of coups) age = Math.min(age, (m - q + 16) % 16);
  // le tuyau grave le plus loin de ceux qui jouent
  let k = 2, loin = -1; for (let i = 1; i < 22; i++) { const d = Math.min(...[...pris].map((q) => Math.abs(q - i))); if (d > loin) { loin = d; k = i; } }
  T.fenetre(0, 0, 127, BORD - 1); mini(T, X0 + k * PAS + 2, BORD - 1 + (1 - vie) * 8 + 1 - 2.4 * Math.exp(-age * 0.3), { pose: 'guette', r: 3.6, du: 0.3, cache: false }); T.fenetre();
}
