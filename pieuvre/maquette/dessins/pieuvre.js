// L'ALLUMAGE : un silence, une ligne plate ; un coup de kick, et l'onde devient la pieuvre du logo, puis le nom.
// Gravé dans la carte : moins de deux secondes.
import { bezier, borne, mel, L } from './toile.js';
import { fin } from './lettres.js';
import { adoucir, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'À L’ALLUMAGE', figure: 'la pieuvre du logo, l’onde d’un coup',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(15) }, tourne: { t: secondes(4.5) }, boucle: 16,
};
/** L'onde du logo, posée sur les points : les sommets du bras gauche, le cou, la tête ; l'autre moitié est le miroir. */
const X = 24, LIGNE = 41, S = [[3, 41], [6, 38], [10, 45], [14, 36], [18, 52]], COU = [21, 40], TETE = [11, 24];
const PIEUVRE = (() => {
  const P = [], [r, cy] = TETE, q = r * 0.5523;
  for (let i = 1; i < S.length; i++) { const [a, b] = S[i - 1], [c, d] = S[i], w = (c - a) * 0.62; P.push(...bezier([a, b], [a + w, b], [c - w, d], [c, d], 10)); }
  P.push(...bezier(S[4], [20.6, 52], [21, 45], COU, 10), ...bezier(COU, [21, 35.5], [X - r, cy + 8], [X - r, cy], 12), ...bezier([X - r, cy], [X - r, cy - q], [X - q, cy - r], [X, cy - r], 12));
  return [...P, ...P.slice(0, -1).reverse().map(([x, y]) => [2 * X - x, y])];
})();
/** La même ligne, plate : chaque point à sa place le long du trait, d'un bord à l'autre de l'écran. */
const PLAT = (() => { let s = 0; const c = PIEUVRE.map(([x, y], i) => (s += i ? Math.hypot(x - PIEUVRE[i - 1][0], y - PIEUVRE[i - 1][1]) : 0)); return c.map((v) => [(v / s) * (L - 1), LIGNE]); })();

export function dessiner(T, _, t) {
  const p = pas(t) % 16, age = p - 4;
  if (age < 0) { T.trait([[0, LIGNE], [borne(p / 3) * (L - 1), LIGNE]], 15); return; }
  // le coup : la ligne se ramasse, dépasse un peu, se pose
  const kx = 1 - Math.exp(-age * 1.9), ky = 1 - Math.exp(-age * 0.95) * Math.cos(age * 1.7);
  const P = PIEUVRE.map(([x, y], i) => [mel(PLAT[i][0], x, kx), mel(LIGNE, y, ky)]); T.trait(T.hd ? adoucir(P) : P, 15);
  // les yeux s'ouvrent, et clignent une fois
  const clin = p > 12.6 && p < 13.4, o = borne((p - 6.5) / 1.2);
  if (o > 0 && T.hd) yeux(T, { x: X, y: 40 }, { og: clin ? 0 : 1, od: clin ? 0 : 1, n: 15 * o });
  else if (o > 0) for (const x of [X - 5, X - 4, X + 4, X + 5]) { T.pt(x, 26, 15 * o); if (!clin) T.pt(x, 25, 15 * o); }
  [...'TAKOTAKT'].forEach((c, i) => { const k = borne((p - 8 - i * 0.5) / 0.8); if (k > 0) fin(T, 49 + i * 10, 26, c, 3, Math.max(1, Math.round(15 * k))); });
}
