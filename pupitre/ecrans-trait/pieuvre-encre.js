// UN MOMENT, quand on arrête tout d'un coup : elle sursaute, lâche son encre et disparaît dedans. Il ne reste que ses yeux,
// puis plus rien. Le nuage est au trait : des ronds dont on ne garde que le bord du dehors.
import { arc, borne, lisse, mel, sur } from './toile.js';
import { fin, petit } from './lettres.js';
import { corps, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MOMENT · PANIC', figure: 'la pieuvre disparaît dans son encre',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(4.4) }, tourne: { t: secondes(8.6) }, boucle: 16,
};
/** Les ronds du nuage : où, de quel rayon, et de combien chacun monte quand il l'avale. */
const RONDS = [[72, 57, 7, 6], [80, 49, 8, 16], [92, 46, 10, 27], [105, 47, 9, 28], [115, 52, 8, 18], [123, 59, 7, 8], [84, 61, 10, 0], [98, 58, 13, 4], [112, 63, 10, 0], [97, 46, 9, 14], [86, 53, 7, 8], [110, 54, 7, 8]];
function nuage(T, k, monte, t) {
  if (k <= 0) return;
  const R = RONDS.map(([x, y, r, h], i) => [mel(96, x, k), mel(56, y, k) - h * monte, (r + 2.5 * monte) * k + 0.5 * Math.sin(t * 5 + i * 2)]).filter((r) => r[2] > 1);
  for (const [x, y, r] of R) T.cacher(arc(x, y, r));
  R.forEach(([x, y, r], i) => {
    let L = [];
    const pose = () => { if (L.length > (T.hd ? Math.max(3, 75 / r) : 1)) T.trait(L, 15); L = []; };
    const n = T.hd ? 360 : 72; for (let a = 0; a <= n; a++) { const q = sur(x, y, r, a / n); if (R.some(([u, v, s], j) => j !== i && Math.hypot(q[0] - u, q[1] - v) < s - 0.05)) { if (T.hd && L.length) L.push(q); pose(); } else L.push(q); }
    pose();
  });
  // ce qui tourne dedans
  if (!T.hd || k > 0.8) for (const [x, y, r, d] of [[86, 57, 4, 0], [104, 55, 5, 0.45], [116, 61, 3, 0.2]]) T.trait(arc(mel(96, x, k), y - 12 * monte, r * k, r * k, d + t * 0.3, d + t * 0.3 + 0.6), 6);
}
export function dessiner(T, _, t) {
  const p = pas(t) % 16, k = lisse((p - 1.2) / 2), monte = lisse((p - 5.5) / 3), saute = lisse((p - 0.4) / 1.6), fini = lisse((p - 13.5) / 2);
  const C = { x: mel(95, 97, saute), y: mel(46, 33, saute) + 8 * monte, r: 11, rot: mel(0, 0.03, saute), ey: 1 + 0.12 * Math.sin(borne((p - 0.4) / 2) * Math.PI) };
  const [bx, by] = [C.x, C.y], onduler = Math.sin(p * Math.PI) * 1.6;
  if (monte < 1 && fini <= 0) {
    const haut = lisse((p - 0.6) / 1.4), m = (c, u0, v0, u1, v1, o = 0) => [bx + c * mel(u0, u1, haut) + o * onduler, by + mel(v0, v1, haut)];
    const bras = (c) => souple([[bx + c * 3, by + (c > 0 ? 0.9 : -0.9) * haut], m(c, 5, 10, 6, 9), m(c, 9, 0, 12, 7), m(c, 13, 9, 16, 0), m(c, 17, 1, 15, -7, 0.5), m(c, 20, 8, 19, -13, 1)]), g = bras(-1), d = bras(1);
    T.trait(corps(C, g, d), 15);
  }
  nuage(T, k, monte, t);
  // ses yeux restent un moment dans le noir, clignent, et s'en vont
  if (p < 12.5) yeux(T, C, { l: 3, og: p > 10.4 && p < 11 ? 0 : 1, od: p > 10.4 && p < 11 ? 0 : 1, du: p > 9 ? Math.sin((p - 9) * 2.2) * 2 : -1, ecart: 5 });
  if (fini > 0) T.voile(1 - fini);
  fin(T, 3, 10, 'PANIC', 5, 15); petit(T, 3, 38, 'ALL NOTES OFF', 8);
}
