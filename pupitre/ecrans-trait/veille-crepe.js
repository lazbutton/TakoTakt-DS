// AU REPOS : elle fait sauter une crêpe. Une fois, deux fois, de plus en plus haut ; la troisième ne redescend pas. Elle attend,
// nous regarde ; la crêpe lui tombe sur la tête. Elle la décolle, et la remet dans la poêle.
import { arc, grille, lisse, mel } from './toile.js';
import { pieuvre, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 160;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre fait sauter une crêpe',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'où elle s’installe, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(35) }, tourne: { t: secondes(103) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };
const vol = (p, a, b) => (p > a && p < b ? (p - a) / (b - a) : -1);
/** Une crêpe à plat, ou qui tourne : `h` sa hauteur vue de face, `rot` son penchant. */
const crepe = (T, x, y, h, rot, n) => { const O = arc(x, y, 9, Math.max(0.6, h), 0, 1, rot); T.cacher(O); T.trait(O, n); };

export function dessiner(T, { place = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, dx = Math.round(place * 18), X = 50 + dx;
  // la poêle : elle se baisse, remonte d'un coup, se baisse encore quand la crêpe retombe
  const elan = [16, 40, 64].reduce((s, a) => s + cle(p, [[a - 5, 0], [a - 1.2, 3.5], [a + 0.6, -5], [a + 5, 0]]), 0), choc = [24, 50, 141].reduce((s, a) => s + (p > a && p < a + 5 ? 3 * Math.sin(((p - a) / 5) * Math.PI) : 0), 0);
  const px = X + 39, py = grille(45 + elan + choc);
  const plie = [16, 40, 64].reduce((s, a) => s + cle(p, [[a - 5, 0], [a - 1.2, 1], [a + 1, -0.6], [a + 5, 0]]), 0), coup = p > 96 && p < 101 ? Math.sin(((p - 96) / 5) * Math.PI) : 0, C = { x: X, y: 45 + plie * 1.6 + coup * 3, r: 11, ex: 1 + coup * 0.1, ey: 1 - coup * 0.14 };
  // la crêpe : où elle en est
  const v1 = vol(p, 16, 24), v2 = vol(p, 40, 50), monte = vol(p, 64, 69), chute = vol(p, 92, 96), remet = vol(p, 132, 141), surTete = p >= 96 && p < 124, tenue = p >= 124 && p <= 132;
  const haut = chute >= 0 || surTete ? -1 : Math.max(v1, v2, monte) >= 0 || (p > 69 && p < 92) ? 1 : 0;
  // où elle regarde : la crêpe, puis le ciel, puis nous
  const du = cle(p, [[0, 1.4], [64, 1.4], [70, 0.8], [77, 0.8], [80, 0], [87, 0], [89, 0.6], [92, 0], [103, 0], [106, -2], [110, -2], [112, 2], [116, 2], [118, 0], [124, 0], [131, 1], [140, 1.4], [160, 1.4]]), dv = cle(p, [[0, -1], [14, -1], [19, 1.6], [24, -1], [38, -1], [45, 2.8], [50, -1], [62, -1], [69, 3.4], [77, 3.4], [80, 0], [87, 0], [89, 3.4], [94, 3.4], [97, 0], [116, 0], [121, 3], [126, 3], [136, 2.5], [141, -1], [160, -1]]);
  const clin = [8, 33, 74, 83, 84.4, 99, 101.5, 114, 150].some((q) => Math.abs(p - q) < 0.55), gauche = cle(p, [[116, 0], [122, 1], [134, 1], [139, 0]]), jette = cle(p, [[124, 0], [132, 1]]);
  const main = [X + 20 + 1.5 * Math.min(1, Math.abs(elan) / 3), py + 1], M2 = [mel(X - 18, mel(X - 14, X - 11, jette), gauche), mel(54, mel(C.y - 17, C.y - 32, jette), gauche)];
  pieuvre(T, C, { sol: 62, d: { main, coude: 4 }, g: gauche > 0.02 ? { main: M2, coude: 3 } : {}, humeur: clin ? 'clos' : p > 96 && p < 98.5 ? 'effort' : 'ouverts', du, dv, n: 11 });
  T.trait([main, [px - 10, py]], 8); T.trait([[px - 11, py - 3], [px - 9, py + 1], [px + 9, py + 1], [px + 11, py - 3]], 8);
  if (v1 >= 0) crepe(T, px, py - 1 - 4 * 17 * v1 * (1 - v1), 6 * Math.abs(Math.sin(v1 * Math.PI)), 0.02 * Math.sin(v1 * 6), 11);
  else if (v2 >= 0) crepe(T, px, py - 1 - 4 * 30 * v2 * (1 - v2), 6 * Math.abs(Math.sin(v2 * 2 * Math.PI)), 0.03 * Math.sin(v2 * 6), 11);
  else if (monte >= 0) crepe(T, px - 3 * monte, py - 1 - 58 * monte ** 0.8, 6 * Math.abs(Math.sin(monte * 2.4 * Math.PI)), 0.05 * monte, 11);
  else if (chute >= 0) crepe(T, X + 1, mel(-10, C.y - 28, chute ** 1.5), 2.4 * Math.sin(chute * Math.PI), 0.02, 11);
  else if (surTete) { // posée en béret : elle retombe de chaque côté
    const y = C.y - 16 * C.ey, r = 12.6, m = p < 99 ? 0.8 * Math.sin((p - 96) * 5) : 0, D = [...arc(X, y, r * C.ex, r * C.ey, -0.2, 0.2), [X + 14, y + m], [X + 12.5, y + 2.2 + m], [X + 8, y - 5], [X + 3, y - 3.4], [X - 2, y - 5.4], [X - 7, y - 3.8], [X - 12.5, y + 1.4 - m], [X - 14, y - 1 - m]], F = [...D.slice(0, -8), ...souple([D[D.length - 9], ...D.slice(-8), D[0]], 5).slice(1)];
    if (T.hd) { const A = D.slice(0, -8), Q = Array.from({ length: 16 }, (_, i) => A[Math.round(((i + 0.8) / 16.6) * (A.length - 1))]), Z = [...Q, ...D.slice(-8)], N = Z.length, R = souple([Z[N - 2], Z[N - 1], ...Z, Z[0], Z[1]], 10).slice(20, -10); T.cacher(R); T.trait(R, 11); return; }
    T.cacher(F); T.trait(F, 11);
  } else if (tenue) crepe(T, mel(X, M2[0] + 9, jette), mel(C.y - 25, M2[1], jette), mel(4, 2.4, jette), mel(-0.06, -0.02, jette), 11);
  else if (remet >= 0) crepe(T, mel(X - 2, px, remet), mel(C.y - 32, py - 1, remet) - 4 * 6 * remet * (1 - remet), 5 * Math.abs(Math.cos(remet * 1.5 * Math.PI)) * (1 - remet * 0.6), 0.1 * (1 - remet), 11);
  else if (!haut) T.trait([[px - 9, py - 1], [px + 9, py - 1]], 11);
}
