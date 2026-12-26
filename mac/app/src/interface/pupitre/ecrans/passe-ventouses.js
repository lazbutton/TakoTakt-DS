// PASSAGE : quatre bras montent du bas, s'accrochent en haut de la page et l'arrachent d'un coup vers le bas.
import { borne, L, mel } from './toile.js';
import { souple } from './poulpe.js';
import { coller, DUREE, tour } from './passages.js';

const BRAS = [[14, 30, 1], [47, 40, -1], [80, 88, 1], [113, 98, -1]]; // où le bras accroche, d'où il vient, de quel côté il s'enroule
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
  titre: 'PASSAGE · GRAB', figure: 'des bras emportent la page',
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
  // deux images et demie pour monter et s'accrocher, le reste pour tout emporter
  const p = k * 7, monte = borne(p / 2.4) ** 0.7, tire = borne((p - 2) / 4.6) ** 1.35, haut = 66 * tire;
  const bord = (x) => { const s = Math.min(...BRAS.map(([a]) => Math.abs(x - a))); return haut - 1.5 + (tire ? -0.028 * s * s * Math.min(1, tire * 4) : 0); };
  if (tire) { coller(T, apres, (x, y) => borne(bord(x) - y + 0.5)); coller(T, avant, (x, y) => pale * borne(y - bord(x) + 0.5), 0, haut); const ligne = T.hd ? Array.from({ length: 4 * L + 9 }, (_, x) => [x / 4 - 1, bord(x / 4 - 1)]) : Array.from({ length: L }, (_, x) => [x, bord(x)]); if (T.hd) ourlet(T, ligne); T.trait(ligne, 15); } else coller(T, avant, () => pale);
  if (!T.hd) for (let i = 0; i < T.p.length; i++) if (T.p[i] < 3.2) T.p[i] = 0; // les gris trop faibles ne valent pas leur poids
  BRAS.forEach(([x, x0, c], i) => {
    const y = tire ? haut + 1.5 : mel(74, 3, borne(monte * 1.15 - (i % 2) * 0.13)), B = [x0, 90], s = (y + 84) / 2, u = borne((78 - y) / 60, 0.25);
    if (T.hd) { // une ligne souple jusqu'au bord, puis une vraie spirale
      const b0 = x0 - c * -2 * (i % 2 ? 1 : -1) * c, cx = x + c * 1.2, cy = y + 4.6 - 4 * (tire ? 1 : monte), r0 = 5.6, tours = 0.86, M = souple([[b0, 96], [b0 + c * 5 * u, s + 12 * u], [x - c * 6 * u, s - 6 * u], [cx - c * r0 - c * 0.4, cy + 7 * u], [cx - c * r0, cy]], 26);
      for (let j = 1; j <= 60; j++) { const q = j / 60, f = q * tours * 2 * Math.PI, r = mel(r0, 1.9, q ** 0.85); M.push([cx - c * Math.cos(f) * r, cy - Math.sin(f) * r]); }
      const G = grosFin(M, (z) => mel(5, 0.95, z ** 1.25)); T.cacher(G); T.trait(G, 15); return;
    }
    // le bras ondule, puis s'enroule sur le bord
    const M = souple([B, [x0 + c * 5 * u, s + 12 * u], [x - c * 6 * u, s - 6 * u], [x - c * 3, y + 7], [x, y], [x + c * 5, y - 1], [x + c * 6, y + 4], [x + c * 3, y + 5]], 8), G = gros(M, 5, 1.5); T.cacher(G); T.trait(G, 15);
  });
}
