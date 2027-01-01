// UN MOMENT, une seconde, quand on passe à une piste d'accords ou de clavier : la pieuvre joue du piano. Le clavier prend
// toute la largeur, comme si on y était assis ; ses bras courent d'une touche à l'autre, et ce sont les vraies notes.
// Les huit instruments (`joue-…`) prennent ici leur façon d'écrire le nom de la piste et de suivre ses notes.
import { grille, lisse, mel } from './toile.js';
import { bref, fin, largeurFin, largeurPetit, petit } from './lettres.js';
import { bras, corps, pieuvre, place, regard, souple } from './poulpe.js';
import { NOTES, pas, secondes } from './musique.js';

const RIEN = { nom: '' };
/** La fiche d'un instrument : tous la même, à ceci près. */
export const fiche = (nom, figure, piste, son, notes, quand, encore, boucle = 16) => ({
  titre: `TRACK · ${nom}`, figure, molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'piste', quoi: 'le nom de la piste où l’on arrive', quand: 'quand on en change' }, { cle: 'son', quoi: 'le nom de son son', quand: 'quand on en change' },
    { cle: 'notes', quoi: 'les notes de la mesure qui joue : p le pas, n la note, l la durée en pas, f la force (0 à 1)', quand: 'quand on en change' }, { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], piste, son, notes, t: secondes(quand) }, tourne: { t: secondes(encore) }, boucle,
});
/** Le nom en grand, le son dessous, à partir de (x, y) ; `droite` : (x, y) est le coin droit ; `max` : la place du nom, en points ;
 *  `large` : celle du son. Trop longs, même au plus petit, ils passent en petites capitales, un mot par ligne au besoin. `bas` : le pied du nom ne bouge pas. */
export function enseigne(T, x, y, piste, son, { r = 4, max = 70, large = 99, droite = false, bas = 0 } = {}) {
  const lignes = (s, Y, l, n) => { const a = bref(s, l), b = bref(bref(s, 999).slice(a.length).replace(/^\S+/, ''), l), L = b ? [a, b] : [a]; L.forEach((q, i) => petit(T, droite ? x - largeurPetit(q) + 1 : x, Y + i * 8, q, n)); return L.length * 8 - 3; };
  while (r > 2 && largeurFin(piste, r) > max) r--; const l = largeurFin(piste, r), h = l > max ? 13 : 4 * r + 1, Y = bas ? y + bas - h : y;
  if (l > max) lignes(piste, Y, max, 15); else fin(T, droite ? x - l + 1 : x, Y, piste, r, 15);
  if (son) lignes(son, Y + h + 4, large, 8);
}
/** Où en est la partition : la note qui sonne, celle qui vient, et `k`, de l'une à l'autre (0 à 1, juste avant qu'elle tombe). */
export function suivre(notes, t, vite = 1.3) {
  const p = pas(t) % 16, N = notes.map((q) => ({ ...q, age: (((p - q.p) % 16) + 16) % 16 })).sort((a, b) => a.age - b.age), ici = N[0], apres = N[N.length - 1], dans = 16 - apres.age;
  return { ici, apres, dans, k: lisse(1 - dans / vite), tenue: ici.age < ici.l, coup: Math.exp(-ici.age * 1.1) * ici.f };
}
/** En haute définition, un tracé long s'adoucit (ses vrais angles restent) ; sur le Pupitre, il ne change pas. */
export function doux(T, P) {
  if (!T.hd) return P; P = P.filter(([x, y], i) => !i || Math.hypot(x - P[i - 1][0], y - P[i - 1][1]) > 0.01); for (let g = 0; g < 2; g++) { const R = [P[0]]; for (let i = 1; i + 1 < P.length; i++) { const [a, b] = P[i - 1], [x, y] = P[i], [u, w] = P[i + 1], c = Math.hypot(x - a, y - b) * Math.hypot(u - x, w - y); if (!c) continue; if (((x - a) * (u - x) + (y - b) * (w - y)) / c > 0.5) R.push([mel(x, a, 0.25), mel(y, b, 0.25)], [mel(x, u, 0.25), mel(y, w, 0.25)]); else R.push([x, y]); } R.push(P[P.length - 1]); P = R; } return P;
}
/** Un côté de la pieuvre, raccordé à sa tête quand elle se penche. `c` : -1 à gauche, 1 à droite. */
export function raccord(T, C, c, B) { if (!T.hd || !B.length) return B; const [x, y] = place(C, c * 3, 0), dx = x - B[0][0], dy = y - B[0][1]; return B.map(([a, b], i) => { const k = Math.max(0, 1 - i / 7); return [a + dx * k, b + dy * k]; }); }
/** Comme `pieuvre`, raccordée et adoucie en haute définition. */
export function debout(T, C, { g = {}, d = {}, sol, humeur, du, dv } = {}) {
  if (!T.hd) return pieuvre(T, C, { g, d, sol, humeur, du, dv });
  T.trait(doux(T, corps(C, raccord(T, C, -1, bras(C, -1, { sol, ...g })), raccord(T, C, 1, bras(C, 1, { sol, ...d })))), 15); regard(T, C, humeur, { du, dv });
}
export const FICHE = fiche('KEYS', 'la pieuvre au piano', 'CHORDS', 'AMBRE', NOTES.CHORDS, 6.4, 11);

const BLANCHES = [0, 2, 4, 5, 7, 9, 11], CLE = 45, BAS = 63, LARGE = 8, GRAVE = 60;
/** Le milieu d'une touche, et si elle est noire. */
const touche = (n) => { const d = n - GRAVE, o = Math.floor(d / 12), c = ((d % 12) + 12) % 12, i = BLANCHES.indexOf(c); return i >= 0 ? { x: (o * 7 + i) * LARGE + 4, noire: false } : { x: (o * 7 + BLANCHES.filter((q) => q < c).length) * LARGE, noire: true }; };
/** À l'octave près : la main gauche dans la première, la droite dans la dernière. */
const dansClavier = (n, droite) => { const de = GRAVE + (droite ? 15 : 0); return de + ((((n - de) % 12) + 12) % 12); };

export function dessiner(T, { piste, son, notes }, t) {
  const N = [...notes].sort((a, b) => a.n - b.n).map((q, i) => ({ ...q, n: dansClavier(q.n, i >= notes.length / 2) })), S = suivre(N, t), temps = pas(t) / 4, balance = Math.sin(temps * Math.PI);
  const C = { x: 92, y: 41 - grille(S.coup * 1.5), r: 11, rot: 0.012 * balance };
  // elle, derrière ; ses pieds disparaissent sous le clavier
  const cotes = [[], []]; if (!T.hd) T.trait(corps(C, [[C.x - 3, C.y], [C.x - 4, 50]], [[C.x + 3, C.y], [C.x + 4, 50]]), 15); regard(T, C, S.coup > 0.55 ? 'clos' : 'ouverts', { du: (touche(S.ici.n).x - C.x) * 0.03, dv: -2.5 });
  T.cacher([[0, CLE], [127, CLE], [127, 63], [0, 63]]);
  // le clavier : les blanches, puis les noires
  const basse = new Set(N.filter((q) => { const a = (((pas(t) - q.p) % 16) + 16) % 16; return a < q.l; }).map((q) => q.n));
  T.trait([[0, CLE], [127, CLE]], 9);
  for (let x = LARGE; x < 128; x += LARGE) T.trait([[x, CLE], [x, BAS]], 5);
  for (let n = GRAVE; n < GRAVE + 27; n++) {
    const { x, noire } = touche(n), on = basse.has(n);
    if (noire) { const h = CLE + (on ? 11 : 9), F = [[x - 2, CLE], [x + 2, CLE], [x + 2, h], [x - 2, h], [x - 2, CLE]]; T.cacher(F); T.trait(F, on ? 15 : 8); }
    else if (on) T.trait([[x - 4, CLE], [x - 4, BAS], [x + 4, BAS], [x + 4, CLE]], 15);
  }
  // un bras par moitié du clavier : il attend au-dessus de sa prochaine note, et tombe dessus
  const moitie = [N.slice(0, Math.ceil(N.length / 2)), N.slice(Math.ceil(N.length / 2))];
  moitie.forEach((M, i) => {
    if (!M.length) return; const q = suivre(M, t, 2), a = touche(q.ici.n), b = touche(q.apres.n), c = i ? 1 : -1, leve = q.tenue ? 0 : 5 - 5 * Math.min(1, q.k * 1.2), X = mel(a.x, b.x, q.k), Y = mel(a.noire ? 53 : 58, b.noire ? 53 : 58, q.k) - leve - 7 * Math.sin(q.k * Math.PI);
    const D = [C.x + c * 3, C.y], E = [C.x + c * 10, C.y + 1], m = [mel(E[0], X, 0.55), Math.min(E[1], Y) - 11 - Math.abs(X - E[0]) * 0.06];
    const B = souple([D, [C.x + c * 5, C.y + 3], E, m, [X - (X - m[0]) * 0.12, Y - 6], [X, Y]]); if (T.hd) cotes[i] = raccord(T, C, c, B); else T.trait(B, 15);
  });
  if (T.hd) T.trait(doux(T, corps(C, ...cotes)), 15);
  enseigne(T, 1, 1, piste, son, { max: 72 });
}
