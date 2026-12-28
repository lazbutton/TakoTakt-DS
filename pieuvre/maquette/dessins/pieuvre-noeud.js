// UN MOMENT, quand le processeur est plein : elle pend la tête en bas, prise dans ses propres bras. Plus il est chargé, plus
// le nœud se serre. À droite, la charge en très grand.
import { borne, mel } from './toile.js';
import { finADroite } from './lettres.js';
import { corps, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MOMENT · LOAD', figure: 'la pieuvre, ses bras en nœud',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'charge', quoi: 'la charge du moteur audio, 0 à 100', quand: 'dix fois par seconde, au-dessus de 90' }],
  repos: { v: [0, 0, 0, 0], charge: 95, t: secondes(3) }, tourne: { charge: 100, t: secondes(9) }, boucle: 16,
};
/** Là où un trait se croise lui-même, l'un passe dessus : l'autre s'interrompt de part et d'autre, et cela alterne. */
export function croise(T, P, n = 15) {
  T.trait(P, n);
  const R = [], G = T.hd ? 1.7 : 2;
  for (let i = 0; i + 1 < P.length; i++) for (let j = i + 2; j + 1 < P.length; j++) {
    if (T.hd) { const loin = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]); if (loin > 2) { j += Math.floor(loin / 0.55) - 3; continue; } } // les points se suivent à moins d'un demi : trop loin, on saute
    const [a, b] = P[i], [c, d] = P[i + 1], [e, f] = P[j], [g, h] = P[j + 1], D = (c - a) * (h - f) - (d - b) * (g - e); if (!D) continue;
    const u = ((e - a) * (h - f) - (f - b) * (g - e)) / D, v = ((e - a) * (d - b) - (f - b) * (c - a)) / D;
    if (u >= 0 && u < 1 && v >= 0 && v < 1) R.push([i + u, j + v]);
  }
  const ordre = R.flat().sort((a, b) => a - b);
  for (const [i, j] of R) {
    const q = ordre.indexOf(i) % 2 === 0 ? i : j, k = Math.floor(q), c = [mel(P[k][0], P[k + 1][0], q - k), mel(P[k][1], P[k + 1][1], q - k)], S = [c];
    for (const s of [-1, 1]) for (let m = s < 0 ? k : k + 1, l = 0; m >= 0 && m < P.length && l < 3.2; m += s) { l = Math.hypot(P[m][0] - c[0], P[m][1] - c[1]); if (s < 0) S.unshift(P[m]); else S.push(P[m]); }
    const N = S.map((p, m) => { const a = S[Math.max(0, m - 1)], b = S[Math.min(S.length - 1, m + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    T.cacher([...S.map((p, m) => [p[0] + N[m][0] * G, p[1] + N[m][1] * G]), ...S.map((p, m) => [p[0] - N[m][0] * G, p[1] - N[m][1] * G]).reverse()]); T.trait(S, n);
  }
}
export function dessiner(T, { charge }, t) {
  const p = pas(t), serre = borne((charge - 80) / 20), k = mel(1.12, 0.94, serre), X = 32, a = 0.05 * Math.sin((p / 16) * 2 * Math.PI), b = 0.6 * Math.sin((p / 4) * 2 * Math.PI) * serre;
  // tout pend d'un point au-dessus de l'écran, et se balance
  const tourne = ([x, y]) => [X + (x - X) * Math.cos(a) - (y + 8) * Math.sin(a), -8 + (x - X) * Math.sin(a) + (y + 8) * Math.cos(a)];
  const [cx, cy] = tourne([X, 35]), C = { x: cx, y: cy, r: 10, rot: 0.5 + a / (2 * Math.PI), ey: 1 + 0.02 * b };
  const c = Math.cos(a) * 2.73, s = Math.sin(a) * 2.73;
  // la tête en bas : sa gauche est à droite de l'écran
  const bras = (L, d) => souple([[cx + d * c, cy + d * s], ...L.map(([u, v]) => tourne([X + u * k * 1.08, v - 1 + b]))], 5);
  const g = bras([[-1, 30], [-13, 26], [-20, 17], [-13, 8], [0, 9], [11, 16], [22, 21], [25, 12], [19, 4]], 1), d = bras([[1, 30], [13, 25], [19, 15], [10, 5], [-3, 14], [-11, 19], [-22, 25], [-27, 18], [-25, 8]], -1);
  croise(T, corps(C, g, d));
  // ses yeux tournent : elle a le vertige
  yeux(T, C, { l: 3, ecart: 4.8, du: 1.3 * Math.cos((p / 8) * 2 * Math.PI), dv: 1.3 * Math.sin((p / 8) * 2 * Math.PI), og: 1, od: p % 8 < 0.7 ? 0 : 1 });
  finADroite(T, 124, 5, 'LOAD', 3, 15); finADroite(T, 124, 26, charge, 8, 15);
}
