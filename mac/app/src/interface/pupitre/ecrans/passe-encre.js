// PASSAGE : un jet d'encre. Elle surgit, l'encre part d'elle et couvre la page ; une image de nuit, on ne voit que ses
// yeux ; puis l'encre s'ouvre du milieu, et c'est la page suivante.
import { borne, H, L, mel, TOUR } from './toile.js';
import { pieuvre } from './poulpe.js';
import { coller, DUREE, tour } from './passages.js';

const C = [64, 34];
/** Le bord du nuage : des bosses rondes, qui se retournent en creux quand il s'ouvre. */
const suivre = (V, x) => { const i = Math.min(V.length - 2, Math.floor(x)); return V[i] + (V[i + 1] - V[i]) * (x - i); }; // d'une image à l'autre, sans à-coup
const bordFin = (R, tourne, creux) => Array.from({ length: 1321 }, (_, i) => { const a = i / 1320, b = Math.abs(Math.sin((a * 5.5 + tourne) * TOUR)), r = R * (1 + (creux ? -0.16 : 0.16) * (b - 0.5) + 0.05 * Math.sin((a * 3 + tourne) * TOUR)); return [C[0] + Math.sin(a * TOUR) * r * 1.35, C[1] - Math.cos(a * TOUR) * r]; });
const bord = (R, tourne, creux) => Array.from({ length: 193 }, (_, i) => { const a = i / 192, b = Math.abs(Math.sin((a * 5.5 + tourne) * TOUR)) ** 0.7, r = R * (1 + (creux ? -0.13 : 0.13) * (b - 0.5) + 0.07 * Math.sin((a * 3 + tourne) * TOUR)); return [C[0] + Math.sin(a * TOUR) * r * 1.35, C[1] - Math.cos(a * TOUR) * r]; });
/** Un masque : 1 dans la forme. */
function dedans(pts) {
  const R = pts.map(([x, y]) => Math.hypot((x - C[0]) / 1.35, y - C[1])), n = pts.length - 1;
  return (x, y) => { const u = (x - C[0]) / 1.35, v = y - C[1], a = ((Math.atan2(u, -v) / TOUR + 1) % 1) * n, i = Math.floor(a); return borne(R[i] + (R[i + 1] - R[i]) * (a - i) - Math.hypot(u, v) + 0.5); };
}
/** En haute définition : du noir de part et d'autre d'une ligne, pour que les deux pages n'y arrivent pas en escalier. */
const ourlet = (T, P, w = 1.3) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (l < 1e-6) continue; const u = (-(d - b) / l) * w, v = ((c - a) / l) * w, x = ((c - a) / l) * 0.4, y = ((d - b) / l) * 0.4; T.cacher([[a + u - x, b + v - y], [c + u + x, d + v + y], [c - u + x, d - v + y], [a - u - x, b - v - y]]); } };
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'PASSAGE · INK', figure: 'la pieuvre crache son encre',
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
  if (T.hd) { // la même chose, sans marches : elle s'approche dans son encre jusqu'à n'être plus que deux yeux
    const p = k * 7;
    if (p < 3) {
      const encre = bordFin(suivre([0, 21, 46, 78], p), 0.13, false), d = dedans(encre); coller(T, avant, (x, y) => 1 - d(x, y)); ourlet(T, encre, 1.1); T.cacher(encre); T.trait(encre, 15);
      const f = Math.min(1, Math.max(0, (p - 1.55) / 0.9)); if (f) for (const [x, y, r] of [[22, 20, 5], [104, 24, 6], [36, 50, 4], [97, 48, 4]]) { const X = mel(C[0], x, 0.6 + 0.4 * f), Y = mel(C[1], y, 0.6 + 0.4 * f); T.trait(Array.from({ length: 40 }, (_, i) => { const a = 0.1 + (i / 39) * 0.7; return [X + Math.sin(a * TOUR) * r, Y - Math.cos(a * TOUR) * r]; }), 7 * f); }
    } else if (p > 3.5) { const trou = bordFin(p < 4 ? (p - 3.5) * 34 : suivre([17, 40, 62, 100], p - 4), 0.4, true); coller(T, apres, dedans(trou)); ourlet(T, trou, 1.1); T.trait(trou, mel(15, 9, Math.min(1, Math.max(0, p - 5)))); }
    if (p < 1.6) { const r = Math.min(8, 0.3 * suivre([0, 21, 46, 78], p)); pieuvre(T, { x: C[0], y: 31 + (14.5 * r) / 11, r }); }
    else if (p < 3.6) { const u = (p - 1.6) / 2, z = mel(1.5, 5.4, u), e = mel(3.3, 12, u); for (const c of [-1, 1]) T.carre(C[0] + c * e, 31, z, 15, z * Math.min(1, (3.6 - p) / 0.25)); }
    return;
  }
  const p = k * 7, encre = bord([0, 21, 46, 74][Math.min(3, Math.round(p))] ?? 74, 0.13, false);
  if (p < 2.6) {
    const d = dedans(encre); coller(T, avant, (x, y) => 1 - d(x, y)); T.trait(encre, 15);
    if (p > 1.4) for (const [x, y, r] of [[22, 20, 5], [104, 24, 6], [36, 50, 4], [97, 48, 4]]) T.trait(Array.from({ length: 20 }, (_, i) => { const a = 0.1 + (i / 19) * 0.7; return [x + Math.sin(a * TOUR) * r, y - Math.cos(a * TOUR) * r]; }), 6);
  } else {
    const trou = bord([0, 0, 0, 0, 17, 40, 62][Math.min(6, Math.round(p))], 0.4, true), d = dedans(trou);
    if (p > 3.5) { coller(T, apres, d); T.trait(trou, p > 5.5 ? 10 : 15); }
  }
  // elle : d'abord entière, puis ses yeux seuls, grands ouverts ; elle est partie quand l'encre s'ouvre
  if (p < 1.6) pieuvre(T, { x: C[0], y: 40, r: 7 }, { humeur: 'ouverts' });
  else if (p < 3.6) { const l = p < 2.6 ? 3 : 5, e = p < 2.6 ? 6 : 11; for (const c of [-1, 1]) for (let i = 0; i < l; i++) for (let j = 0; j < l; j++) T.pt(C[0] + c * e - (l >> 1) + i, C[1] - 5 + j, 15); }
}
