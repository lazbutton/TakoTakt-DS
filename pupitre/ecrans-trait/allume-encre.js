// L'ALLUMAGE, d'une autre façon : une goutte d'encre tombe, éclate, couvre tout ; puis l'encre se retire et laisse le nom, les
// bras, la tête. Les deux dernières gouttes sont ses yeux. Gravé dans la carte : moins de deux secondes.
// Ce que les cinq allumages partagent est ici : la dernière image de `pieuvre.js`, à laquelle chacun arrive au point près.
import { arc, bezier, borne, grille, hasard, lisse, mel } from './toile.js';
import { fin } from './lettres.js';
import { corps, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

// --- La dernière image ---------------------------------------------------------------------------------------------------
/** Le logo : son cou, sa taille ; et son bras de gauche, du cou au bout (l'autre est son miroir). Les nombres de `pieuvre.js`. */
export const LOGO = { x: 24, y: 40, r: 11, rot: 0, ex: 1, ey: 1 };
const S = [[3, 41], [6, 38], [10, 45], [14, 36], [18, 52]];
export const GAUCHE = (() => { const P = []; for (let i = 1; i < S.length; i++) { const [a, b] = S[i - 1], [c, d] = S[i], w = (c - a) * 0.62; P.push(...bezier([a, b], [a + w, b], [c - w, d], [c, d], 10)); } return [...P, ...bezier(S[4], [20.6, 52], [21, 45], [21, 40], 10)].reverse(); })();
export const DROITE = GAUCHE.map(([x, y]) => [48 - x, y]);
/** Une ligne, repassée en `n` points à égale distance. */
export function repasse(P, n = 54) {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, i) => { const v = (i / n) * s.at(-1); let j = 1; while (j < P.length - 1 && s[j] < v) j++; const u = s[j] > s[j - 1] ? (v - s[j - 1]) / (s[j] - s[j - 1]) : 0; return [mel(P[j - 1][0], P[j][0], u), mel(P[j - 1][1], P[j][1], u)]; });
}
/** D'une pose au logo : `C`, `g`, `d` la pose ; k = 1, le logo exactement. Rend où elle en est, et son trait. */
export function versLogo(C, g, d, k) {
  if (k >= 1) return [LOGO, grille.fine ? corps(LOGO, GAUCHE, DROITE) : [...[...GAUCHE].reverse(), ...tete(LOGO), ...DROITE]];
  const D = { ...LOGO }; for (const q in D) D[q] = mel(C[q] ?? (q[0] === 'e' ? 1 : 0), LOGO[q], k);
  const m = (A, B) => { if (k <= 0) return A; const n = grille.fine ? 160 : 54, a = repasse(A, n), b = repasse(B, n); return a.map(([x, y], i) => [mel(x, b[i][0], k), mel(y, b[i][1], k)]); };
  return [D, corps(D, m(g, GAUCHE), m(d, DROITE))];
}
/** Le nom, lettre après lettre : `quand(i)`, de 0 à 1, où en est la lettre i. */
export function nom(T, quand) { [...'TAKOTAKT'].forEach((c, i) => { const k = borne(quand(i)); if (k > 0) fin(T, 49 + i * 10, 26, c, 3, Math.max(1, Math.round(15 * k))); }); }
/** Le moment, en pas : deux secondes en font dix-huit et demi, le reste tient l'image. */
export const DUREE = 28, moment = (t) => pas(t) % DUREE;

// --- L'encre --------------------------------------------------------------------------------------------------------------
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'À L’ALLUMAGE · INK', figure: 'une tache d’encre se retire et la laisse',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(9.6) }, tourne: { t: secondes(4) }, boucle: DUREE,
};
/** Une tache : un rond, et onze doigts qui dépassent chacun de son côté ; `q` : combien ; `w` : elle bouge. */
const DOIGTS = Array.from({ length: 11 }, (_, i) => [(i + 0.7 * (hasard(i, 3) - 0.5)) / 11, 0.35 + 0.65 * hasard(i, 8), 0.02 + 0.012 * hasard(i, 5)]);
const tache = (x, y, r, q, w) => Array.from({ length: grille.fine ? 577 : 145 }, (_, i, A = grille.fine ? 576 : 144) => { const u = i / A; let f = 1 + 0.05 * Math.sin(2 * Math.PI * (3 * u + w)); for (const [a, l, e] of DOIGTS) { const d = Math.abs(((u - a + 1.5) % 1) - 0.5); f += q * l * Math.exp(-((d / e) ** 2)); } return [x + Math.cos(u * 2 * Math.PI) * r * f, y + Math.sin(u * 2 * Math.PI) * r * f]; });
export function dessiner(T, _, t) {
  const p = moment(t);
  // la goutte, qui s'étire en tombant
  if (p < 2.2) { const y = mel(-10, 32, (p / 2.2) ** 1.6), h = 5 + p * 2; T.trait([...bezier([64, y - h], [64, y - 3], [60, y - 2], [60, y + 1.5], 10), ...arc(64, y + 1.5, 4, 4, 0.75, 0.25), ...bezier([68, y + 1.5], [68, y - 2], [64, y - 3], [64, y - h], 10)], 15); return; }
  const vient = borne((p - 2.2) / 3.2), part = lisse((p - 4.4) / 9), deux = lisse((p - 13) / 2);
  if (p >= 5.4) {
    const [, P] = versLogo(LOGO, GAUCHE, DROITE, 1); T.trait(P, 15);
  }
  let bord = 0; // jusqu'où va l'encre, à la hauteur du nom : une lettre attend qu'elle soit passée
  if (deux <= 0) {
    const r = p < 5.4 ? mel(5, 92, vient ** 1.5) : mel(5.4, 92, (1 - borne((p - 5.4) / 7.6)) ** 1.7), x = mel(64, 24, part), y = mel(32, 25.5, part), P = tache(x, y, r, (p < 5.4 ? mel(0.9, 0.45, vient) : mel(0.45, 0.12, part)) * borne((r - 4) / 8), p * 0.05);
    // et ce qui traîne derrière
    if (p >= 5.4) for (let i = 0; i < 5; i++) { const a = i * 1.1 - 1.6, q = 2.4 * (1 - lisse((part - 0.2 - i * 0.1) / 0.3)); if (q > 0.5 && part > 0.15 + i * 0.05) { const X = x + Math.cos(a) * r * 1.3 + 4, Y = y + Math.sin(a) * r * 0.9; if (Y < 20 || Y > 43) T.rond(X, Y, q, 9); } }
    T.cacher(P); T.trait(P, 15);
    for (const [u, v] of P) if (v > 22 && v < 42) bord = Math.max(bord, u);
    // ce qui a giclé
    if (p < 5) for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.5, d = r * 1.5 + 8 + (i % 3) * 7, q = 2.2 - vient * 1.2; if (q > 0.6) T.rond(64 + Math.cos(a) * d, 32 + Math.sin(a) * d * 0.8, q, 15); }
  } else if (deux < 1) { // elle se partage : une goutte pour chaque œil
    const R = [-1, 1].map((s) => [24 + s * mel(0.5, 4.5, deux), 25.5, mel(5.2, 1, deux)]);
    for (const r of R) T.cacher(arc(...r)); for (const r of R) T.trait(arc(...r), 15); for (const [x, y, r] of R) if (r > 2) T.cacher(arc(x, y, r - 1));
  } else yeux(T, LOGO, p > 16 && p < 16.8 ? { og: 0, od: 0 } : {});
  if (p >= 5.4) nom(T, (i) => (47 + i * 10 - bord) / 5);
}
