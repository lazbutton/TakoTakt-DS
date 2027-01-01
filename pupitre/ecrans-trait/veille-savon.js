// LE REPOS, les bulles de savon : deux petites, qu'elle regarde partir. Puis une grande, plus grande qu'elle ; elle recule à
// mesure qu'elle gonfle, elle n'ose plus bouger. La bulle se décroche, monte, éclate.
import { arc, lisse, mel, TOUR } from './toile.js';
import { bras, corps, onde, place, regard, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre fait des bulles de savon',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(80) }, tourne: { t: secondes(38) }, boucle: 128,
};
const cle = (p, K) => { let i = 0; while (i + 1 < K.length && K[i + 1][0] <= p) i++; const [a, x] = K[i], [b, y] = K[i + 1] ?? [a + 1, x]; return mel(x, y, lisse((p - a) / (b - a))); };
/** Quand chacune commence, se décroche, éclate ; son rayon ; où elle va. */
const BULLES = [[2, 9, 40, 3, [104, 6]], [12, 20, 50, 4.5, [88, -8]], [44, 90, 112, 16, [92, 21]]];

export function dessiner(T, _, t) {
  const p = pas(t) % 128, recul = cle(p, [[0, 0], [46, 0], [88, 1], [96, 0.5], [112, 0.6], [113, 1.2], [118, 0], [128, 0]]);
  const C = { x: 27 - recul * 2, y: 44, r: 10.5, rot: -0.05 * recul }, anneau = [54, 33];
  let suivie = [70, 40]; const rondes = [];
  for (const [d, f, fin, R, [bx, by]] of BULLES) {
    if (p < d || p > fin + 5) continue;
    const g = lisse((p - d) / (f - d)), r = 1.5 + (R - 1.5) * g, v = Math.max(0, (p - f) / (fin - f)), x = mel(anneau[0] + 3 + r, bx, v) + (v ? Math.sin((p / 16) * TOUR) * 1.5 * v : 0), y = mel(anneau[1], by, v * v * 0.4 + v * 0.6);
    if (p > fin) { const e = (p - fin) / 5; for (let k = 0; k < 10; k++) { const a = (k / 10) * TOUR, q = r + 1 + e * 4; T.trait([[x + Math.cos(a) * q, y + Math.sin(a) * q], [x + Math.cos(a) * (q + 2), y + Math.sin(a) * (q + 2)]], 10 * (1 - e)); } suivie = [x, y]; continue; }
    rondes.push([x, y, r, p < f ? 1 : v]); suivie = [x, y];
  }
  for (const [x, y, r, v] of rondes) { const w = Math.sin((p / 4) * TOUR) * 0.05 * Math.min(1, r / 6), O = arc(x, y, r * (1 + w), r * (1 - w)); T.trait(O, 8); if (r > 3.5) { T.trait(arc(x, y, r - 2.5, r - 2.5, 0.78, 0.92), 6); if (r > 9) T.trait(arc(x, y, r - 2.5, r - 2.5, 0.33, 0.39), 4); } }
  // l'anneau, au bout de sa tige
  const main = [46 - recul * 1.5, 41]; T.trait([main, [anneau[0] - 2, anneau[1] + 2.4]], 6); T.trait(arc(anneau[0], anneau[1], 2, 3), 7);
  // elle, et son petit pot
  const g = bras(C, -1, { sol: 58 }), k = 10.5 / 11, d = [[C.x + 3 * k, C.y], [C.x + 6 * k, 58], [C.x + 10 * k, 50]];
  if (T.hd) T.trait(corps(C, [place(C, -3, 0), ...onde([[C.x - 3 * k, C.y + 2], [C.x - 6 * k, 58], [C.x - 10 * k, 49], [C.x - 14 * k, 57], [C.x - 18 * k, 53]], 20)], souple([place(C, 3, 0), [C.x + 3.1, C.y + 4], [C.x + 5.7, 57.6], [C.x + 9.6, 50.4], [C.x + 14, 52.4], [C.x + 17.6, 47], main], 20)), 10); else
  T.trait(corps(C, g, [...bras(C, 1, { sol: 58, main, coude: 5 })]), 10);
  T.trait([[53, 52], [53, 58], [61, 58], [61, 52]], 5); T.trait([[53, 54], [61, 54]], 4);
  const surprise = p > 112 && p < 117, l = Math.hypot(suivie[0] - C.x, suivie[1] - 30); regard(T, C, surprise ? 'surpris' : (p > 118 && p < 119.5) || (p > 34 && p < 35.5) ? 'clos' : 'ouverts', { du: surprise ? 0 : ((suivie[0] - C.x) / l) * 2.4, dv: surprise ? 0 : (-(suivie[1] - 30) / l) * 2.6, n: 13 });
}
