// LE REPOS, l'heure du thé : elle est dans la tasse, comme dans un bain, le sachet sur la tête. Les yeux fermés, la vapeur
// monte ; elle se laisse couler jusqu'aux yeux, fait trois bulles, vérifie que personne n'a vu, et remonte.
import { arc, grille, lisse, mel, TOUR } from './toile.js';
import { place, souple, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre prend son bain dans une tasse de thé',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'ou', quoi: 'où elle se met, de −1 à 1 : autre part à chaque fois', quand: 'quand la veille commence' }],
  repos: { v: [0, 0, 0, 0], ou: 0.45, t: secondes(20) }, tourne: { ou: -0.5, t: secondes(80) }, boucle: 128,
};
const cle = (p, K) => { let i = 0; while (i + 1 < K.length && K[i + 1][0] <= p) i++; const [a, x] = K[i], [b, y] = K[i + 1] ?? [a + 1, x]; return mel(x, y, lisse((p - a) / (b - a))); };

export function dessiner(T, { ou }, t) {
  const p = pas(t) % 128, X = grille(62 + ou * 32), EAU = 40, coule = cle(p, [[0, 0], [50, 0], [68, 12], [100, 12], [110, -1], [116, 0], [128, 0]]);
  const C = { x: X, y: 42 + coule + Math.sin((p / 16) * TOUR) * 0.8, r: 11, rot: cle(p, [[0, 0], [16, 0.02], [46, 0.02], [56, 0], [128, 0]]) };
  // la tasse : le bord du fond, elle, l'eau, puis le devant
  T.trait(arc(X, EAU, 25, 5, -0.25, 0.25), 5);
  const h = tete(C).filter(([, y]) => y < EAU + 1); T.cacher([...h, h[0]]); T.trait(h, 10);
  const ouverts = p > 69 && p < 98 && !(p > 84 && p < 85.5); yeux(T, C, { og: ouverts ? 1 : 0, od: ouverts ? 1 : 0, du: cle(p, [[0, 0], [72, 0], [75, -2.5], [82, -2.5], [87, 2.5], [94, 2.5], [97, 0], [128, 0]]), n: 13 });
  if (coule > 3 && !T.hd) for (const c of [-1, 1]) T.trait([[X + c * 12.5, EAU + 0.5], [X + c * 17, EAU + 0.5]], (coule / 12) * 6);
  // trois bulles
  for (let i = 0; i < 3; i++) { const u = (p - 76 - i * 6) / 7; if (u > 0 && u < 1) T.rond(X + [15, 18, -16][i], EAU - 2 - u * 6, 1.4, 9 * (1 - u * u)); }
  // le sachet sur la tête, son fil, son étiquette
  const [sx, sy] = place(C, 0, 27), S = [[-5, 1], [-4, -4], [0, -5], [4, -4], [5, 1]].map(([a, b]) => [grille(sx + a), grille(sy + b)]); T.cacher(S); T.trait([...S, S[0]], 8);
  const cote = place(C, 11.5, 17), fil = souple([[sx, sy - 5], [sx + 8, sy - 4], [cote[0] + 3.5, Math.min(EAU - 3, cote[1])], [X + 17, EAU + 2], [X + 18, EAU + 9]]); T.trait(fil, 5);
  // le devant de la tasse, l'anse, la soucoupe
  const bord = arc(X, EAU, 25, 5, 0.25, 0.75), flanc = [[X + 25, EAU], [X + 24, 47], [X + 19, 54], [X + 11, 57], [X - 11, 57], [X - 19, 54], [X - 24, 47], [X - 25, EAU]];
  T.cacher([...bord, ...souple(flanc).reverse()]); T.trait(bord, 7); T.trait(souple(flanc), 7);
  T.trait(souple([[X - 25, 43], [X - 32, 42], [X - 33, 48], [X - 28, 51], [X - 22, 51]]), 7); T.trait([[X - 24, 60], [X + 24, 60]], 5);
  T.trait([[X + 18, EAU + 4], [X + 18, EAU + 7]], 5); T.trait([[X + 16, EAU + 8], [X + 20, EAU + 8], [X + 20, EAU + 12], [X + 16, EAU + 12], [X + 16, EAU + 8]], 8);
  // ses bras, accoudés
  for (const c of [-1, 1]) { const b = coule * 0.35; T.trait(souple([[X + c * 11, EAU + 2], [X + c * 12.5, EAU - 1 + b], [X + c * 14.5, EAU + 3], [X + c * 14, EAU + 8 - b * 1.2], [X + c * 11.5, EAU + 9.5 - b * 1.4]], T.hd ? 16 : 8), T.hd ? 10 * lisse(1 - coule / 6) : 10); }
  // en haute définition, l'eau se plisse autour d'elle
  if (T.hd) { const l = mel(4.5, 13, lisse(coule / 9)); T.trait(arc(X, EAU + 0.6, l, l * 0.17, 0.27, 0.73), 5); }
  // la vapeur
  for (const [d, q, l] of [[-17, 0, 21], [20, 0.4, 24], [-25, 0.12, 13]]) { const V = []; for (let s = 0; s <= l; s += 0.5) V.push([X + d + Math.sin((s / 13 - p / 16 + q) * TOUR) * Math.min(2.4, s * 0.25), 33 - s]); T.trait(V, (u) => 6 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) + 0.5); }
}
