// NOTES et PATTERN : une grille, rien d'autre. Le temps va de gauche à droite : un trait par temps, un point par double croche. En hauteur, les notes de
// la gamme (ou les huit fûts), leur nom à gauche. Une note est une pastille posée sur sa ligne, aussi longue qu'elle dure ; un coup est un rond, plus
// grand s'il est plus fort. En pointillé, ce que l'app propose. La toile a la taille qu'on lui donne : la grille la remplit.
import { arc, cadre, mel } from '../dessins/toile.js';
import { largeurPetit, petit, petitADroite } from '../dessins/lettres.js';

/** Où tombe chaque chose sur une toile de L × H points, pour `rangs` lignes et `pas` colonnes ; `marge` : la place des noms, à gauche. */
export function mesures(L, H, rangs, pas, marge = 17) { const x0 = marge, x1 = L - 3, y0 = 12, y1 = H - 5, cw = (x1 - x0) / pas, rh = (y1 - y0) / rangs; return { L, H, x0, x1, y0, y1, cw, rh, rangs, pas, x: (p) => x0 + p * cw, y: (r) => y0 + (r + 0.5) * rh }; }
/** La case sous un point : son pas (négatif : dans les noms), son rang. */
export const caseEn = (g, x, y) => [Math.floor((x - g.x0) / g.cw), Math.floor((y - g.y0) / g.rh)];
/** La pastille d'une note : un rond, qui s'allonge avec elle. */
function pastille(g, p, r, l) { const h = Math.min(g.rh * 0.36, 3.3), a = g.x(p) + 0.7, b = g.x(p + l) - 0.7, y = g.y(r); if (b - a < 2 * h + 0.2) return arc((a + b) / 2, y, Math.max(1, (b - a) / 2), h); const P = [...arc(b - h, y, h, h, 0, 0.5), ...arc(a + h, y, h, h, 0.5, 1)]; P.push(P[0]); return P; }

/** `lignes` : leur nom, et si elles comptent (la tonique, le fût choisi). `notes` : pas, rang, longueur, force, `la` si c'est celle qu'on tient ; `coups` : pas, rang, force de 1 à 9.
 *  `ou` : où en est la lecture. `mots` : ce qu'on peut toucher en haut à droite. Rend les zones de ces mots. */
export function dessiner(T, { g, lignes, premier = 0, notes = [], coups = [], ou = -1, mots = [], vif = -1, pages = 1, page = 0 }) {
  const { x0, x1, y0, y1, cw, rh, pas } = g, zones = []; let droite = x1 + 0.5;
  // en haut à droite, ce que l'app propose, ou ce qu'on en fait
  for (const { s, n = 13, tirets } of [...mots].reverse()) { const w = largeurPetit(s) + 6, x = Math.round(droite - w); T.trait(cadre(x, 1, w, 9), n, tirets ? { tirets: [1.6, 1.6] } : {}); petit(T, x + 3, 3, s, n); zones.push({ x, y: 0, l: w, h: 10.5, mot: s }); droite = x - 3; }
  // les temps : un trait chacun, plus clair au début d'une mesure, son numéro au-dessus ; les doubles croches : un point au pied
  for (let p = 0; p <= pas; p++) { const x = g.x(p), temps = p % 4 === 0, mesure = (premier + p) % 16 === 0; if (temps) T.trait([[x, y0], [x, y1]], mesure ? 6 : 3.4); if (p < pas) T.pt(Math.round(x + cw / 2), Math.round(y1 + 2), temps ? 9 : 4); if (temps && p < pas && x + 6 < droite) petit(T, Math.round(x + 1.5), 5, String((((premier + p) / 4) % 4) + 1), mesure ? 9 : 5); }
  if (pages > 1) { const s = `${page + 1}/${pages}`; petit(T, 1, 3, s, 12); zones.push({ x: 0, y: 0, l: x0 - 2, h: 10.5, mot: 'PAGE' }); }
  // les lignes : une par note de la gamme, ou par fût
  const serre = rh < 5.6; lignes.forEach(({ nom, fort }, r) => { const y = g.y(r), la = r === vif; T.trait([[x0, y], [x1, y]], la ? 8 : fort ? 5 : 2.6); if (!serre || fort || la) petitADroite(T, x0 - 3, Math.round(y - 2), nom, la ? 15 : fort ? 11 : 6); });
  for (const { p, r, l, f = 0.85, neuf, la } of notes) { const a = Math.max(0, p), b = Math.min(pas, p + l); if (b <= a || r < 0 || r >= g.rangs) continue; const P = pastille(g, a, r, b - a); T.cacher(P); T.trait(P, neuf ? 12 : la ? 15 : mel(10, 15, f), neuf ? { tirets: [1.4, 1.4] } : { e: la ? 2.2 : 1.2 }); }
  for (const { p, r, v } of coups) { const x = g.x(p + 0.5), y = g.y(r), R = mel(0.2, 0.42, v / 9) * Math.min(cw, rh), C = arc(x, y, R); T.cacher(C); T.trait(C, mel(9, 15, v / 9), { e: 1.2 }); if (v >= 8) T.trait(arc(x, y, R * 0.36), 15); }
  if (ou >= 0 && ou <= pas) { const x = g.x(ou); T.trait([[x, y0 - 2.5], [x, y1 + 1]], 15); }
  return zones;
}
