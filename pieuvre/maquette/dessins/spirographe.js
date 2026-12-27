// LA SOURCE : un spirographe. L'onde fait le tour d'un cercle, et le crayon la trace en tournant : ronde, à pans, en dents,
// brisée ou changeante. L'unisson pose les copies l'une dans l'autre ; le désaccord fait tourner chacune un peu plus que
// la précédente. Le sub ajoute un grand tour, une octave plus lent.
import { arc, grille, hasard, mel, sur, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

const ONDES = ['SAW', 'SQUARE', 'TRI', 'SINE', 'NOISE', 'TABLE'];
export const FICHE = {
  titre: 'SOUND · SOURCE', figure: 'un spirographe',
  molettes: [
    { nom: 'WAVE', choix: ONDES, app: 'la forme d’onde de l’oscillateur', clic: 'revient à SAW' },
    { nom: 'UNISON', de: 1, a: 7, app: 'le nombre de voix de l’unisson', clic: 'revient à 1' },
    { nom: 'DETUNE', de: 0, a: 50, app: 'le désaccord de l’unisson', clic: 'revient à 0' },
    { nom: 'SUB', de: 0, a: 100, app: 'le niveau du sub, une octave plus bas', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'table', quoi: 'la place dans la table d’ondes (0 à 1), si l’onde est TABLE', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position du morceau (le crayon fait un tour par mesure)', quand: 'message position' },
  ],
  repos: { v: [1, 4, 30, 60], t: secondes(6) },
  tourne: { actif: 2, v: [1, 4, 50, 60] },
  boucle: 32,
};
const C = [96, 22], R = 19, TOUR_SUB = 22;

/** Le rayon de la figure, de 0 à 1, à l'angle `a` (en tours) : c'est l'onde, enroulée. */
const pans = (k) => (a) => { const u = (((a * k) % 1) + 1) % 1; return Math.cos(Math.PI / k) / Math.cos(((u - 0.5) * TOUR) / k); };
const ovale = (a) => 0.68 / Math.hypot(0.68 * Math.cos(a * TOUR), Math.sin(a * TOUR));
const FIGURES = { // `cotes` : pour ne jamais se couper en tournant ; `grand` : son rayon, pour que ses côtés tombent sur la grille ; `vrille` : sinon, le plus grand écart entre deux copies, en tours
  SAW: { points: [0, 1, 2, 3, 4, 5].flatMap((k) => [[k / 6, 1], [k / 6 + 1e-4, 0.6]]), vrille: 0.03 },
  SQUARE: { grand: 14 / Math.SQRT1_2, points: [0, 1, 2, 3].map((k) => [k / 4 + 0.125, 1]), cotes: 4 },
  TRI: { grand: 20, points: [0, 1, 2].map((k) => [k / 3, 1]), cotes: 3 },
  SINE: { rayon: ovale, vrille: 0.045 },
  NOISE: { points: Array.from({ length: 18 }, (_, k) => [(k + 0.6 * hasard(k, 4)) / 18, k % 2 ? mel(0.8, 1, hasard(k, 8)) : mel(0.5, 0.72, hasard(k, 9))]), vrille: 0.03 },
  TABLE: { rayon: (a, w) => mel(ovale(a), pans(4)(a), w), vrille: 0.045 },
};
function courbe(nom, r, tour, w) {
  const { points, rayon } = FIGURES[nom], P = points ?? Array.from({ length: 64 }, (_, i) => [i / 64, rayon(i / 64, w)]);
  return [...P, P[0]].map(([a, h]) => sur(...C, r * h, a + tour));
}
export function dessiner(T, { v, actif, table }, t) {
  const libre = actif < 0, nom = ONDES[Math.round(v[0])], n = Math.round(v[1]), des = v[2] / 50, sub = v[3] / 100, k = pas(t), w = table ?? 0.5 - 0.5 * Math.cos((k / 32) * TOUR);
  const part = (i) => (libre || actif === i ? 1 : 0.5);
  // la première : le crayon passe, le trait pâlit derrière lui
  const m = (k / 16) % 1, grand = FIGURES[nom].grand ?? R, prem = courbe(nom, grand, 0, w); T.trait(prem, (u) => mel(15, 8, (((m - u) % 1) + 1) % 1) * part(0));
  // l'unisson : la même, plus petite, et tournée un peu plus à chaque fois par le désaccord. Chacune cache celle d'avant ;
  // au cœur, celles qui se mélangeraient ne sont pas tracées
  const { cotes, vrille } = FIGURES[nom], q = mel(0.62, 0.77, (n - 2) / 5), b = Math.PI / cotes, tour = des * (cotes ? Math.min(0.5 / cotes, (b - Math.acos(Math.min(1, Math.cos(b) / q))) / TOUR) : vrille);
  for (let i = 1, avant = grand; i < n; i++) {
    const f = cotes ? Math.cos(b) : 0.65, r = cotes ? grille(grand * q ** i * f) / f : grand * q ** i; if ((avant - r) * f < 1.7) break; avant = r; // un côté droit tombe sur la grille
    const P = courbe(nom, r, i * tour, w); T.cacher(P); T.trait(P, libre ? mel(12, 5, i / n) : actif === 1 || actif === 2 ? 15 - i * 1.2 : 5);
  }
  // le sub : un grand tour, deux fois plus lent
  const s = k / 32; if (sub > 0.01) { T.trait(arc(...C, TOUR_SUB, TOUR_SUB, s - sub, s), (u) => mel(sub > 0.98 ? 6 : 3, 11, u) * part(3)); T.pt(...sur(...C, TOUR_SUB, s), 15 * part(3)); }
  // l'onde est un mot : il est en grand, relié à sa molette ; les trois nombres sont sous la figure
  petitAuCentre(T, 16, 8, 'WAVE', grisMot(actif, 0)); fin(T, 1, 16, nom, 4, grisNombre(actif, 0), 2);
  T.trait([[16, 37], [16, 63]], libre ? 5 : actif === 0 ? 15 : 3, { tirets: actif === 0 ? null : [1, 1] });
  for (let i = 1; i < 4; i++) { petitAuCentre(T, 16 + 32 * i, 48, FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + 32 * i, 55, String(Math.round(v[i])), 2, grisNombre(actif, i)); }
}

/** La pieuvre cachée : elle remonte du fond de la spirale en tournoyant, s'arrête au milieu, et suit le crayon des yeux. */
export function cachette(T, { v, table }, t, vie) {
  if (vie <= 0) return; const k = pas(t), nom = ONDES[Math.round(v[0])], P = courbe(nom, FIGURES[nom].grand ?? R, 0, table ?? 0.5 - 0.5 * Math.cos((k / 32) * TOUR)), q = P[Math.floor(((k / 16) % 1) * P.length)], d = Math.hypot(q[0] - C[0], q[1] - C[1]) || 1;
  if (T.hd) { // elle vide la deuxième figure : aucun bout de trait autour d'elle
    const n = Math.round(v[1]), { cotes, vrille, grand = R } = FIGURES[nom], a = mel(0.62, 0.77, (n - 2) / 5), b = Math.PI / cotes; if (n > 1) T.cacher(courbe(nom, (grand * a - 0.6) * vie, (v[2] / 50) * (cotes ? Math.min(0.5 / cotes, (b - Math.acos(Math.min(1, Math.cos(b) / a))) / TOUR) : vrille), table ?? 0.5 - 0.5 * Math.cos((k / 32) * TOUR)));
  } else T.cacher(arc(...C, 9 * vie));
  mini(T, C[0], C[1] + 6 * vie, { r: 0.6 + 3 * vie, rot: 1 - vie, du: (0.42 * (q[0] - C[0])) / d, dv: (0.42 * (q[1] - C[1])) / d });
}
