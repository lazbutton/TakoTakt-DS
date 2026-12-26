// PASSAGE : elle essuie la vitre d'un seul arc, de gauche à droite, un bras énorme passé par-dessus la tête.
import { borne, mel } from './toile.js';
import { regard, tete } from './poulpe.js';
import { coller, DUREE, tour } from './passages.js';

const P = [64, 92]; // l'épaule, sous l'écran
/** Un bras énorme, vu de près : son contour, autour d'une ligne ; épais de `a` à la base, de `b` au bout. */
function gros(M, a, b) {
  const g = [], d = [], N = M.length - 1;
  M.forEach(([x, y], i) => { const [p, q] = [M[Math.max(0, i - 1)], M[Math.min(N, i + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e = mel(a, b, (i / N) ** 0.8), u = ((q[1] - p[1]) / l) * e, v = (-(q[0] - p[0]) / l) * e; g.push([x + u, y + v]); d.push([x - u, y - v]); });
  const [x, y] = M[N], [p] = [M[N - 1]], s = Math.atan2(y - p[1], x - p[0]), bout = Array.from({ length: 9 }, (_, i) => { const t = s - Math.PI / 2 + (i / 8) * Math.PI; return [x + Math.cos(t) * b, y + Math.sin(t) * b]; });
  return [...g, ...bout, ...d.reverse()];
}
/** Le même en haute définition : `P`, une ligne serrée ; `e(u)`, son épaisseur au long du bras (u : de 0 à 1). */
function grosFin(P, e) {
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const N = P.length - 1, g = [], d = []; let s = 0; P.forEach(([x, y], i) => { const [a, b] = P[Math.max(0, i - 1)], [p, q] = P[Math.min(N, i + 1)], l = Math.hypot(p - a, q - b) || 1, w = e(S[i] / S[N]), u = ((q - b) / l) * w, v = (-(p - a) / l) * w; g.push([x + u, y + v]); d.push([x - u, y - v]); s = Math.atan2(q - b, p - a); });
  const [x, y] = P[N], w = e(1), bout = Array.from({ length: 25 }, (_, i) => { const t = s - Math.PI / 2 + (i / 24) * Math.PI; return [x + Math.cos(t) * w, y + Math.sin(t) * w]; }); return [...g, ...bout, ...d.reverse()];
}
/** En haute définition : du noir de part et d'autre d'une ligne, pour que les deux pages n'y arrivent pas en escalier. */
const ourlet = (T, P, w = 1.3) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (l < 1e-6) continue; const u = (-(d - b) / l) * w, v = ((c - a) / l) * w, x = ((c - a) / l) * 0.4, y = ((d - b) / l) * 0.4; T.cacher([[a + u - x, b + v - y], [c + u + x, d + v + y], [c - u + x, d - v + y], [a - u - x, b - v - y]]); } };
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'PASSAGE · WIPE', figure: 'un bras essuie la vitre',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'avant', quoi: 'l’image de la page qu’on quitte', quand: 'une fois, au départ' }, { cle: 'apres', quoi: 'l’image de la page qui vient', quand: 'à chaque image' },
    { cle: 'k', quoi: 'où en est le passage, de 0 à 1 ; sept images', quand: 'à chaque image' },
  ],
  repos: { v: [0, 0, 0, 0], t: 0.5 + (3 / 7) * DUREE }, tourne: { t: 1.7 + (4 / 7) * DUREE }, boucle: 33.6,
};

export function dessiner(T, etat, t) {
  const o = etat.apres ? etat : tour(t), { avant, apres } = o, k = etat.k ?? o.k;
  if (k <= 0) return coller(T, avant); if (k >= 1) return coller(T, apres);
  const pale = 1 - 0.66 * Math.min(1, k * 5); // la page qu’on quitte s’efface : le geste est seul à être blanc
  // l'angle du bras ; il traîne en partant, et dépasse à l'arrivée
  const a = mel(-1.02, 1.32, k ** 0.95), plie = 0.5 * Math.cos(k * Math.PI), angle = (r) => a - plie * (r / 90) ** 2;
  const M = Array.from({ length: 29 }, (_, i) => { const r = 16 + (i / 28) * 64, q = angle(r); return [P[0] + Math.sin(q) * r, P[1] - Math.cos(q) * r]; });
  const [ex, ey] = M[28], [px, py] = M[26], s = Math.atan2(ey - py, ex - px), sens = plie > 0 ? 1 : -1; let bx = ex, by = ey; // le bout s'enroule
  for (let i = 1; i <= 12; i++) { const q = s - sens * i * 0.3; bx += Math.cos(q) * 1.7; by += Math.sin(q) * 1.7; M.push([bx, by]); }
  const B = gros(M, 10, 1.8), derriere = (x, y) => { const u = x - P[0], v = P[1] - y, r = Math.hypot(u, v); return borne((angle(Math.min(r, 110)) - Math.atan2(u, v)) * r + 0.5); };
  coller(T, avant, (x, y) => pale * (1 - derriere(x, y))); coller(T, apres, derriere);
  if (T.hd) { // plus serré : le bras, puis sa boucle, qui tourne de plus en plus ; au-delà du bout, la vitre est coupée net
    const F = Array.from({ length: 81 }, (_, i) => { const r = 12 + (i / 80) * 68, q = angle(r); return [P[0] + Math.sin(q) * r, P[1] - Math.cos(q) * r]; }); let [u, v] = F[80], q = Math.atan2(v - F[79][1], u - F[79][0]);
    ourlet(T, Array.from({ length: 23 }, (_, i) => { const r = 78 + i * 2.4, z = angle(Math.min(r, 110)); return [P[0] + Math.sin(z) * r, P[1] - Math.cos(z) * r]; }), 1);
    for (let i = 1; i <= 70; i++) { q -= borne(plie * 5, -1, 1) * 0.086 * (i / 70) ** 0.8; u += Math.cos(q) * 0.33; v += Math.sin(q) * 0.33; F.push([u, v]); }
    const G = grosFin(F, (z) => mel(10, 1.2, z ** 1.1)); T.cacher(G); T.trait(G, 15);
  } else { T.cacher(B); T.trait(B, 15); }
  // elle regarde par-dessous ce qu'elle fait
  const C = { x: 64, y: 90 - 20 * Math.sin(Math.PI * Math.min(1, 0.2 + k * 0.8)), r: 14 }; T.cacher(tete(C)); T.trait(tete(C), 15); regard(T, C, 'ouverts', { du: 3 * Math.sin(a), dv: 3 });
}
