// AU REPOS : pendue par deux bras au bord de l'écran, elle se balance. Elle en lâche un, regarde, le remet, prend de l'élan, et
// s'en va le long du bord, un bras après l'autre ; elle revient par l'autre côté.
import { lisse, mel } from './toile.js';
import { bras, corps, regard } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 224, LONG = 40, PRISE = 17;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre se balance au bord de l’écran',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'où elle se pend, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(43) }, tourne: { t: secondes(111) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };

export function dessiner(T, { place = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, X0 = 64 + Math.round(place * 18); if (p >= 146 && p < 158) return;
  // le chemin : quatre fois, la main de droite avance, puis celle de gauche la rejoint
  const part = p >= 96 && p < 158, q = part ? Math.min(4, (p - 96) / 12) : p >= 158 && p < 206 ? (p - 158) / 12 - 4 : 0, k = Math.floor(q), f = q - k, hd = lisse(f * 2), hg = lisse(f * 2 - 1), bouge = q !== 0;
  const A = bouge ? 0 : cle(p, [[0, 6], [12, 6], [64, 6], [80, 12], [96, 0], [206, 0], [216, 6], [224, 6]]), s = A * Math.sin((p / 16) * 2 * Math.PI), creux = Math.sin(((f * 2) % 1) * Math.PI);
  let g = [X0 + 24 * (k + hg) - PRISE, bouge && f > 0.5 ? 9 * creux : 0], d = [X0 + 24 * (k + hd) + PRISE, bouge && f < 0.5 ? 9 * creux : 0];
  const x = (g[0] + d[0]) / 2 + s + (bouge ? 4 * Math.sin(f * 4 * Math.PI) : 0), y = LONG + (bouge ? 2.5 * creux : 0) - (s * s) / 80, penche = bouge ? 0.16 * Math.sin(f * 2 * Math.PI) : s / LONG;
  // un bras se lâche, fait signe, et reprend sa place
  const lache = cle(p, [[22, 0], [28, 1], [58, 1], [64, 0]]); if (lache > 0) { const w = 3.5 * Math.sin((p / 4) * Math.PI) * cle(p, [[34, 0], [37, 1], [50, 1], [53, 0]]), haut = cle(p, [[30, 0], [35, 1], [51, 1], [56, 0]]); d = [mel(d[0], x + 22 + w, lache), mel(0, mel(y + 8, y - 17, haut), lache)]; }
  // elle se dessine droite, puis se penche autour de son cou
  const c = Math.cos(penche), z = Math.sin(penche), tourne = ([a, b]) => [x + (a - x) * c + (b - y) * z, y - (a - x) * z + (b - y) * c], droit = ([a, b]) => [x + (a - x) * c - (b - y) * z, y + (a - x) * z + (b - y) * c];
  const C = { x, y, r: 9.5 }, traine = bouge ? -3 * Math.sin(f * 4 * Math.PI) : -A * 0.35 * Math.cos((p / 16) * 2 * Math.PI), un = (e, m) => bras(C, e, { sol: y + 14, main: droit(m), coude: 3, pied: traine, hanche: 4 });
  if (T.hd) for (const m of [g, d]) if (m[1] === 0) m[1] = -1.5; // ses mains passent derrière le bord
  T.trait(corps(C, un(-1, g), un(1, d)).map(tourne), 11);
  const clin = [12, 41, 47, 72, 91, 210].some((m) => Math.abs(p - m) < 0.6);
  regard(T, { ...C, rot: -penche / (2 * Math.PI) }, clin ? 'clos' : 'ouverts', { du: cle(p, [[0, 0], [22, 0], [26, 2], [31, 2], [34, 0], [84, 0], [90, 2], [200, 2], [208, 0], [224, 0]]), dv: bouge ? 1.2 : 0, n: 14 });
}
