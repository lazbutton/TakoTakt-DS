// LIVE, en images, avec elle : la fanfare. Une petite pieuvre par piste, huit au plus, chacune avec son instrument, dans
// l'ordre des pistes : les cymbales aux accords, le soubassophone à la basse, le triangle à l'arpège, la trompette à la
// mélodie, la grosse caisse à la batterie, puis un drapeau, un trombone et un tambourin. Elles marchent au pas, un pas par
// kick ; chacune saute quand elle joue, d'autant plus haut que la note est haute ; coupée, elle dort sur place. La caisse
// lance un pétard, le charley des confettis.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { corps, mini, place, regard, souple, tete } from './poulpe.js';
import { frappe, NOTES, pas, PISTES, RYTHME, SCENES, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'LIVE · VIEW', figure: 'la fanfare des petites pieuvres',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nb', quoi: 'le nombre de pistes, huit au plus : autant de musiciennes', quand: 'quand il change' },
    { cle: 'jouent', quoi: 'les pistes qui jouent (vrai ou faux, une par piste)', quand: 'quand la scène change' },
    { cle: 'energie', quoi: 'l’énergie de la scène, de 0 à 1 : la hauteur des sauts, les confettis', quand: 'quand elle change' },
    { cle: 'notes', quoi: 'chaque note de chaque piste : hauteur, longueur, force, pas', quand: 'à chaque note' },
    { cle: 'coups', quoi: 'chaque coup de kick, de caisse et de charley, sa force', quand: 'à chaque coup' },
    { cle: 't', quoi: 'la position du morceau', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nb: 5, jouent: SCENES[1].jouent, energie: 0.2, t: secondes(10.6) },
  tourne: { jouent: SCENES[6].jouent, energie: 1, t: secondes(12.6) },
  boucle: 32,
};

const mod = (a, b) => ((a % b) + b) % b, TOUR = 2 * Math.PI, SOL = 57;
/** Ce que jouent la sixième, la septième et la huitième piste, dans la démonstration : leurs pas. */
const AUTRES = [[0, 8], [2, 6, 11], [4, 7, 12, 15]], enNotes = (P) => P.map((p, i) => ({ p, n: 60 + 4 * i, f: 0.85 })), kit = () => { const l = [...RYTHME[0]].flatMap((c, s) => (c === '.' ? [] : [s])); return enNotes(l.length ? l : [0]).map((q) => ({ ...q, n: 60 })); };
/** La dernière note d'une piste : son âge, sa force, sa hauteur entre la plus grave et la plus aiguë de la mesure. */
function jeu(i, p) {
  const N = PISTES[i]?.kit ? kit() : PISTES[i] ? NOTES[PISTES[i].nom] : enNotes(AUTRES[i - 5]), bas = Math.min(...N.map((q) => q.n)), haut = Math.max(...N.map((q) => q.n)); let r = { age: 99 };
  for (const q of N) { const age = mod(p - q.p, 16); if (age < r.age) r = { age, f: q.f, h: haut > bas ? (q.n - bas) / (haut - bas) : 0.4 }; } return r;
}
/** Leurs instruments. (x, y) : son cou ; `z` : la taille ; `e` : la note, qui s'éteint ; `h` : sa hauteur ; `g` : son gris.
 *  Un seul trait d'elle à lui, et de la place autour : à seize points par musicienne, un détail de plus ferait une tache. */
const INSTRUMENTS = [
  (T, x, y, z, e, h, g) => { const o = mel(6.5, 1.3, e), v = -13; for (const c of [-1, 1]) { T.trait(souple([[x + c * z, y], [x + c * 6 * z, y - 2 * z], [x + c * 6.8 * z, y - 7 * z], [x + c * o * z, y + v * z]]), g * 0.8); T.trait([[x + c * o * z, y + (v - 3.2) * z], [x + c * (o + 0.6) * z, y + v * z], [x + c * o * z, y + (v + 3) * z]], g); } if (e > 0.4) for (const c of [-1, 0, 1]) T.trait([[x + c * 3 * z, y - 19 * z], [x + c * 5.5 * z, y - (20 + 3 * e) * z]], 15 * e); },
  (T, x, y, z, e, h, g) => { const r = (3.4 + 1.6 * e) * z, b = [x + 4 * z, y - 15.5 * z], O = arc(b[0], b[1], r); T.trait(souple([[x + z, y], [x + 5.5 * z, y + 0.5 * z], [x + 7.2 * z, y - 5 * z], [x + 6.4 * z, y - 12.5 * z]]), g); T.cacher(O); T.trait(O, g); T.pt(b[0], b[1], g); },
  (T, x, y, z, e, h, g) => { const a = [x + 6.8 * z, y - 11.5 * z], w = 2.7 * z, H = 4.8 * z, q = 1.2 * Math.sin(e * 6) * e; T.trait(souple([[x + z, y], [x + 4 * z, y + 0.4 * z], [x + 6.6 * z, y - 3.5 * z], [a[0] + 0.2 * z, a[1] + H + 1.6]]), g * 0.8); T.trait([a, [a[0] + w + q, a[1] + H], [a[0] - w + q, a[1] + H], a], g); if (e > 0.25) for (const [u, v] of [[-3.2, -2], [0, -3.4], [3.2, -2]]) T.trait([[a[0] + u * 0.6 * z, a[1] + v * 0.7 * z], [a[0] + u * (0.7 + 0.5 * e) * z, a[1] + v * (0.9 + 0.6 * e) * z]], 15 * e); },
  (T, x, y, z, e, h, g) => { const w = mel(-0.3, -0.85, h), u = Math.cos(w), v = Math.sin(w), q = (d, c) => [x + 3 * z + (u * d - v * c) * z, y - 3.5 * z + (v * d + u * c) * z], F = [q(5, 0), q(8, -2.6 - e), q(8, 2.6 + e), q(5, 0)]; T.trait([q(0.8, 0), q(5, 0)], g); T.trait(F, g); if (e > 0.3) for (const c of [-1, 0, 1]) T.trait([q(9.5, c * 3), q(10 + 3 * e, c * 4.4)], 15 * e); },
  (T, x, y, z, e, h, g) => { const r = Math.round(3.9 * z), c = [x, grille(y + 5.6 * z) - grille(3.9 * z) + 1], O = arc(...c, r + 0.7 * e); T.cacher(O); T.trait(O, g); if (e > 0.2) T.rond(...c, r * 0.45, g * e); for (const d of [-1, 1]) { const m = [x + d * mel(7.4, 5.4, e) * z, y + mel(-4, 1, e) * z]; T.trait([[x + d * 4 * z, y + 0.6 * z], m], g * 0.8); T.rond(m[0], m[1], 0.9 * z, g); } },
  (T, x, y, z, e, h, g, p) => { const X = grille(x + 6 * z), H = y - 21 * z, F = (v) => Array.from({ length: 8 }, (_, i) => [X - i * 1.35 * z, H + v + mel(0.5, 1.7, e) * z * Math.sin(i * 0.9 + (p / 4) * TOUR) * (i / 7)]); T.trait([[X, y + 3 * z], [X, H]], g * 0.7); T.trait([[x + z, y], [X, y - z]], g * 0.8); T.trait([...F(0), ...F(5 * z).reverse(), F(0)[0]], g); },
  (T, x, y, z, e, h, g) => { const a = x + 3.5 * z, b = Math.min(x + mel(6.5, 10.5, h) * z, x + 10 * z), Y = grille(y - 3.5 * z); T.trait([[a, Y], [b, Y], [b, Y + 2.6 * z], [a + z, Y + 2.6 * z]], g); if (e > 0.3) for (const c of [0, 1]) T.trait([[b + 1.6 * z, Y - 1 + c * 4 * z], [b + (1.6 + 2 * e) * z, Y - 1 + c * 4 * z]], 15 * e); },
  (T, x, y, z, e, h, g) => { const a = [x - 6.2 * z, y - mel(7, 11, e) * z], O = arc(a[0], a[1] - 3 * z, 2.8 * z); T.trait(souple([[x - z, y], [x - 4.5 * z, y - z], a]), g * 0.85); T.trait(O, g); if (e > 0.2) for (let i = 0; i < 5; i++) { const w = (i / 5 - 0.1) * TOUR; T.pt(a[0] + Math.sin(w) * (4 + 2 * (1 - e)) * z, a[1] - 3 * z - Math.cos(w) * (4 + 2 * (1 - e)) * z, 15 * e); } },
];

/** Un petit ovale bien rond, même minuscule. */
const ovale = (cx, cy, rx, ry = rx, rot = 0) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * 2 * Math.PI, u = Math.sin(a) * rx, v = -Math.cos(a) * ry, c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI); return [cx + u * c - v * s, cy + u * s + v * c]; });
/** Les mêmes, en haute définition : mêmes places, mêmes gestes, de vrais instruments. */
const FINS = [
  (T, x, y, z, e, h, g) => { const o = mel(6.5, 1.5, e), v = -13, f = { e: 0.85 }; for (const c of [-1, 1]) { T.trait(souple([[x + c * 1.2 * z, y - 0.2 * z], [x + c * 5.4 * z, y - 1.6 * z], [x + c * 7 * z, y - 7 * z], [x + c * (o + 0.6) * z, y + v * z]]), g * 0.8, f); const D = ovale(x + c * o * z, y + v * z, 0.75 * z, 3.6 * z, c * 0.02); T.cacher(D); T.trait(D, g, f); T.trait([[x + c * (o + 0.6) * z, y + v * z], [x + c * (o + 1.6) * z, y + v * z]], g, { e: 1.3 }); } if (e > 0.25) for (const c of [-1, -0.5, 0, 0.5, 1]) T.trait([[x + c * 3 * z, y - (18.6 - Math.abs(c)) * z], [x + c * (4.2 + 2 * e) * z, y - (19.4 + 3 * e - 1.4 * Math.abs(c)) * z]], 15 * e, { e: 0.8 }); },
  (T, x, y, z, e, h, g) => { const r = (3.6 + 1.6 * e) * z, b = [x + 4 * z, y - 15.5 * z], f = { e: 0.85 }, V = [[x - 4.6 * z, y - 0.5 * z], [x - 1 * z, y + 1.7 * z], [x + 4.6 * z, y + 1.2 * z], [x + 7.2 * z, y - 4.6 * z], [x + 6.6 * z, y - 11.4 * z], [x + 5 * z, y - 13.6 * z]]; for (const d of [-0.55, 0.55]) T.trait(souple(V.map(([a, c], i) => [a + d * z * (i < 3 ? 0.35 : 1), c + d * z * (i < 3 ? 1 : 0.2)])), g * (d < 0 ? 0.65 : 1), f); const O = ovale(b[0], b[1], r); T.cacher(O); T.trait(O, g); T.trait(ovale(b[0] + 0.15 * z, b[1] + 0.2 * z, r * 0.62), g * 0.45, { e: 0.7 }); T.trait(ovale(b[0] + 0.3 * z, b[1] + 0.4 * z, r * 0.24), g * 0.8, { e: 0.8 }); if (e > 0.5) for (const a of [-0.12, 0, 0.12]) T.trait([[b[0] + (r + 1.2 * z) * Math.sin(a * TOUR), b[1] - (r + 1.2 * z) * Math.cos(a * TOUR)], [b[0] + (r + 2.6 * e * z) * Math.sin(a * TOUR), b[1] - (r + 2.6 * e * z) * Math.cos(a * TOUR)]], 15 * e, { e: 0.8 }); },
  (T, x, y, z, e, h, g) => { const a = [x + 6.8 * z, y - 11.5 * z], w = 2.9 * z, H = 5 * z, q = 1.2 * Math.sin(e * 6) * e, f = { e: 0.85 }; T.trait(souple([[x + 1.2 * z, y - 0.2 * z], [x + 4.4 * z, y + 0.3 * z], [x + 9.6 * z, y - 4.6 * z], [x + 9.8 * z, y - 11.6 * z], [a[0] + 0.4 * z, a[1] - 1.6 * z]]), g * 0.8, f); T.trait([[a[0], a[1] - 1.6 * z], a], g * 0.6, { e: 0.6 }); T.trait([[a[0] + w * 0.45 + q, a[1] + H], [a[0] - w * 0.86 + q, a[1] + H], [a[0] - w * 0.96 + q, a[1] + H * 0.9], [a[0] - 0.25 * z, a[1] + 0.2 * z], [a[0] + 0.25 * z, a[1] + 0.2 * z], [a[0] + w + q, a[1] + H * 0.96]], g, { e: 0.95 }); const m = [a[0] + mel(0.6, 0.2, e) * z, a[1] + mel(6.6, 4.4, e) * z]; T.trait([m, [m[0] + 1.9 * z, m[1] + 2.2 * z]], g, f); if (e > 0.25) for (const [u, v] of [[-3.2, -1.6], [0, -3.9], [3.4, -1.6]]) T.trait([[a[0] + u * 0.75 * z, a[1] + v * 0.8 * z], [a[0] + u * (0.85 + 0.5 * e) * z, a[1] + v * (1 + 0.6 * e) * z]], 15 * e, { e: 0.8 }); },
  (T, x, y, z, e, h, g) => { const w = mel(-0.3, -0.85, h), u = Math.cos(w), v = Math.sin(w), q = (d, c) => [x + 3 * z + (u * d - v * c) * z, y - 3.5 * z + (v * d + u * c) * z], b = 2.7 + e, f = { e: 0.8 }; T.trait([q(0.2, 0), q(5.4, 0)], g, { e: 0.95 }); T.trait([q(0.2, -0.5), q(0.2, 0.5)], g, f); T.trait(souple([q(4.4, 0), q(5, 1.2), q(3.4, 1.7), q(1.8, 1.4), q(1.7, 0)], 5), g * 0.85, f); for (const d of [2.4, 3.1, 3.8]) T.trait([q(d, 0), q(d, -1.1)], g * 0.85, f); const P = [...bezier(q(5, 0.35), q(7, 0.45), q(7.8, 1.1), q(8.5, b), 8), ...bezier(q(8.5, b), q(9, 0.8), q(9, -0.8), q(8.5, -b), 8), ...bezier(q(8.5, -b), q(7.8, -1.1), q(7, -0.45), q(5, -0.35), 8)]; T.cacher(P); T.trait(P, g, { e: 0.9 }); T.trait(souple([[x + 1.2 * z, y - 0.2 * z], [x + 3.6 * z, y + 0.6 * z], q(2.9, 1.5)], 5), g * 0.8, f); if (e > 0.25) for (const c of [-1, 0, 1]) T.trait([q(10, c * 3), q(10.4 + 3 * e, c * 4.4)], 15 * e, f); },
  (T, x, y, z, e, h, g) => { const r = 3.9 * z, c = [x, y + 5.6 * z - r + 1], O = ovale(...c, r + 0.7 * e), f = { e: 0.8 }; for (const d of [-1, 1]) { const m = [x + d * mel(7.6, 4.7, e) * z, y + mel(-4.4, 0.6, e) * z], a = [x + d * mel(5.6, 6.6, e) * z, y + mel(0.4, 1, e) * z]; T.trait(souple([[x + d * 1.4 * z, y - 0.2 * z], [x + d * 4 * z, y + 0.1 * z], a], 5), g * 0.8, f); T.trait([a, m], g, f); T.trait([m], g, { e: 2.1 * z / 1.2 }); } T.cacher(O); T.trait(O, g); T.trait(ovale(...c, (r + 0.7 * e) * 0.82), g * 0.5, { e: 0.7 }); for (let i = 0; i < 8; i++) { const a = (i / 8 + 1 / 16) * TOUR; T.trait([[c[0] + Math.sin(a) * r * 0.84, c[1] - Math.cos(a) * r * 0.84], [c[0] + Math.sin(a) * (r + 0.6), c[1] - Math.cos(a) * (r + 0.6)]], g * 0.7, f); } if (e > 0.1) for (const u of [0.25, 0.5]) T.trait(ovale(...c, r * (u + 0.2 * (1 - e))), g * e, f); },
  (T, x, y, z, e, h, g, p) => { const X = x + 6 * z, H = y - 21 * z, F = (v) => Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [X - u * 9.6 * z, H + v + mel(0.5, 1.7, e) * z * Math.sin(u * 6.3 + (p / 4) * TOUR) * u]; }), f = { e: 0.85 }; T.trait([[X, y + 3 * z], [X, H - 0.8 * z]], g * 0.7, f); T.trait([[X, H - 1.3 * z]], g, { e: 1.7 }); T.trait(souple([[x + 1.2 * z, y - 0.2 * z], [x + 3.6 * z, y + 0.4 * z], [X, y - 1.4 * z]], 5), g * 0.8, f); const P = [...F(0), ...F(5.4 * z).reverse(), F(0)[0]]; T.cacher(P); T.trait(P, g, { e: 0.9 }); T.trait(F(2.7 * z), g * 0.5, { e: 0.7 }); },
  (T, x, y, z, e, h, g) => { const a = x + 3 * z, b = Math.min(x + mel(6.5, 10.5, h) * z, x + 10 * z), Y = y - 3.9 * z, f = { e: 0.8 }; T.trait([[a, Y], ...bezier([b - z, Y], [b + 0.6 * z, Y], [b + 0.6 * z, Y + 2.6 * z], [b - z, Y + 2.6 * z], 10), [a + 0.6 * z, Y + 2.6 * z]], g, { e: 0.9 }); T.trait([[a, Y - 0.5 * z], [a, Y + 0.5 * z]], g, f); T.trait([[a + 2.6 * z, Y], [a + 2.6 * z, Y + 2.6 * z]], g * 0.8, f); T.trait(souple([[x + 1.2 * z, y - 0.2 * z], [x + 3.6 * z, y + 0.8 * z], [a + 2.6 * z, Y + 2.6 * z]], 5), g * 0.8, f); if (e > 0.25) for (const c of [0, 1]) T.trait([[b + 1.4 * z, Y - 0.8 * z + c * 4 * z], [b + (1.6 + 2 * e) * z, Y - 1.4 * z + c * 5.2 * z]], 15 * e, f); },
  (T, x, y, z, e, h, g) => { const a = [x - 6.2 * z, y - mel(7, 11, e) * z], c = [a[0], a[1] - 3 * z], O = ovale(...c, 2.9 * z), f = { e: 0.8 }; T.trait(souple([[x - 1.2 * z, y - 0.2 * z], [x - 4.5 * z, y - z], a]), g * 0.85, f); T.cacher(O); T.trait(O, g, { e: 0.9 }); T.trait(ovale(...c, 2.1 * z), g * 0.5, { e: 0.7 }); for (let i = 0; i < 6; i++) { const w = (i / 6 + 0.03 * Math.sin(e * 20) * e) * TOUR; T.trait([[c[0] + Math.sin(w) * 2.5 * z, c[1] - Math.cos(w) * 2.5 * z]], g, { e: 1.2 }); if (e > 0.2) T.trait([[c[0] + Math.sin(w) * (3.9 + 1.4 * (1 - e)) * z, c[1] - Math.cos(w) * (3.9 + 1.4 * (1 - e)) * z], [c[0] + Math.sin(w) * (4.7 + 1.8 * (1 - e)) * z, c[1] - Math.cos(w) * (4.7 + 1.8 * (1 - e)) * z]], 15 * e, f); } },
];
/** Leur shako : un bord, une visière, un galon, un plumet qui bouge. */
function shako(T, C, g, plumet, p, i) {
  const q = (u, v) => place(C, u, v), f = { e: 0.85 }, P = [q(-7.2, 23.6), q(-6.6, 33.5), ...bezier(q(-6.6, 33.5), q(-3, 34.8), q(3, 34.8), q(6.6, 33.5), 8), q(7.2, 23.6), ...bezier(q(7.2, 23.6), q(3, 25.4), q(-3, 25.4), q(-7.2, 23.6), 8)];
  T.cacher(P); T.trait(P, g, f); T.trait(bezier(q(-6.9, 28), q(-3, 29.4), q(3, 29.4), q(6.9, 28), 8), g * 0.5, { e: 0.7 }); T.trait(bezier(q(6.8, 23.9), q(8.4, 23.4), q(9.6, 22.6), q(10.4, 21.4), 8), g, f);
  if (plumet) { const w = 1.6 * Math.sin((p / 4) * TOUR + i); T.trait(souple([q(0, 34.5), q(-0.4 + w * 0.4, 38), q(-1.6 + w, 41.5)], 5), g, { e: 1.5 }); }
}

export function dessiner(T, { nb = 5, jouent, energie }, t) {
  const p = mod(pas(t), 32), kit = jouent[4], k0 = kit ? frappe(0, t) : { age: 99, force: 0 }, ch = kit ? frappe(2, t).age : 99, serre = borne((nb - 5) / 3), r = mel(5.3, 3.8, serre), z = r / 3.6, l = 128 / nb;
  // le pétard de la caisse : à gauche, puis à droite
  const c8 = mod(p - 4, 8); if (kit && c8 < 6) { const g = mod(p - 4, 16) < 8, x = g ? 38 : 92, y = g ? 10 : 8, n = 12, R = mel(5, 15, energie) * (1 - (1 - borne(c8 / 5)) ** 2.5); for (let i = 0; i < n; i++) { const a = (i / n) * TOUR, d = 0.55 * R, gr = mel(13, 0, c8 / 6); if (T.hd) { const u = Math.sin(a), v = -Math.cos(a), k = i % 2 ? 0.72 : 1; T.trait([[x + u * d * k, y + v * d * k + c8 * 0.3], [x + u * R * k, y + v * R * k + c8 * 0.3 + 0.03 * R]], gr * 0.7, { e: 0.8 }); T.trait([[x + u * R * k * 1.12, y + v * R * k * 1.12 + c8 * 0.35]], gr, { e: 1.2 }); continue; } T.trait([[x + Math.sin(a) * d, y - Math.cos(a) * d + c8 * 0.3], [x + Math.sin(a) * R, y - Math.cos(a) * R + c8 * 0.3]], (s) => gr * mel(0.4, 1, s)); } }
  // les confettis du charley
  if (kit) for (const s of [2, 6, 10, 14]) { const age = mod(p - s, 16); if (age > 11) continue; for (let j = 0; j < Math.round(mel(2, 9, energie)); j++) { const x = 128 * hasard(s, j) + 3 * Math.sin(age * 0.8 + j), y = -2 + age * mel(3.2, 5.4, hasard(j, s)), f = Math.sin(age * 1.6 + j * 2), g = mel(5, 14, Math.exp(-age * 0.25)); if (T.hd && y < SOL - 2) { const a = age * 0.9 + j * 1.7, c = 1.35 * Math.cos(a), s = 1.35 * Math.sin(a), k = 0.75 * Math.cos(age * 1.6 + j * 2); T.trait(j % 3 ? [[x - c - s * k, y - s + c * k], [x + c - s * k, y + s + c * k], [x + c + s * k, y + s - c * k], [x - c + s * k, y - s - c * k], [x - c - s * k, y - s + c * k]] : souple([[x - 2, y - 1], [x - 0.8, y + 0.7], [x + 0.6, y - 0.7], [x + 2, y + 1]].map(([u, v]) => [u, v]), 5), g, { e: 0.75 }); continue; } if (y < SOL - 2) T.trait([[x - 1.2 * f, y - 0.6], [x + 1.2 * f, y + 0.6]], g); } }
  // la route : elle tremble sous le pas, des cailloux y défilent
  const tremble = k0.force * Math.exp(-k0.age * 0.8), route = (q) => { const n = Math.floor(q / 4), u = q / 4 - n; return 16 * (n + mel(u, 1 - (1 - u) ** 2.4, 0.7)); };
  T.trait([[0, SOL], [127, SOL]], mel(6, 13, tremble)); for (let i = 0; i < 9; i++) { const x = grille(mod(i * 16 - route(p) + 5, 144) - 8), w = i % 3 ? 1 : 3; T.trait([[x, SOL + 3 + (i % 2) * 2], [x + w, SOL + 3 + (i % 2) * 2]], 6); }
  // elles
  const demi = Math.floor(p / 4) % 2 ? 1 : -1, marche = kit ? lisse(mod(p, 4) / 1.6) : 1;
  for (let i = 0; i < nb; i++) {
    const x = grille(l * (i + 0.5)) - [0, 1, 3, 2, -1, 1, 2, -1][i], joue = jouent[i] ?? 1;
    if (!joue) { mini(T, x, SOL - 1, { pose: 'dort', r, n: 6, temps: p / 8 }); continue; }
    const j = jeu(i, p), e = Math.exp(-j.age * 0.6), g = mel(8.5, 15, Math.exp(-j.age * 0.35)), saut = mel(2.5, 13, energie) * mel(0.55, 1, j.h) * mel(1, 0.8, serre) * j.f * Math.sin(Math.PI * borne(j.age / 2.6));
    const ecrase = 0.09 * Math.exp(-(((j.age - 2.9) * 2) ** 2)) + 0.06 * tremble, y = SOL - 1 - saut, C = { x, y: y - (i === 4 ? 6 : 4) * z, r, rot: 0.02 * demi * (2 * marche - 1), ey: 1 - ecrase, ex: 1 + ecrase };
    // deux pieds seulement, qui se lèvent l'un après l'autre
    const pied = (c) => { const v = kit && c === demi ? 2.4 * z * Math.sin(Math.PI * marche) : 0; return souple([[x + c * z * 0.8, C.y], [x + c * 1.2 * z, C.y + 2.2 * z - v * 0.5], [x + c * 2.6 * z, y - v], [x + c * 4.6 * z, y - 0.8 * z - v]], 5); };
    const JEU = T.hd ? FINS : INSTRUMENTS; if (i === 1 || i === 5) JEU[i](T, x, C.y, z, e, j.h, g, p);
    T.cacher(tete(C)); T.trait(corps(C, pied(-1), pied(1)), g); regard(T, C, i === 3 && e > 0.4 ? 'clos' : 'ouverts', { du: 1.2 });
    if (T.hd) shako(T, C, g, i !== 0 && i !== 1, p, i); if (i !== 1 && i !== 5) JEU[i](T, x, C.y, z, e, j.h, g, p);
  }
}
