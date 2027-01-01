// L'ARPÈGE : une grenouille saute de nénuphar en nénuphar. Un nénuphar par note, de la plus grave, à gauche, à la plus
// aiguë ; une fleur sur chaque octave. Elle se pose quand la note sonne, et les points disent où elle ira : on lit
// l'ordre dans ses sauts. Plus les pas sont longs, plus elle saute haut ; l'humain dérange l'alignement.
import { arc, bezier, borne, grille, hasard, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, largeurFin, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini, souple } from './poulpe.js';

const ORDRES = ['UP', 'DOWN', 'UP-DOWN', 'RANDOM', 'CHORD', 'PLAYED'], VITESSES = [['1/4', 4], ['1/8', 2], ['1/8 T', 4 / 3], ['1/16', 1], ['1/32', 0.5]];
export const FICHE = {
  titre: 'STEPS · ARP', figure: 'une grenouille sur les nénuphars',
  molettes: [
    { nom: 'ORDER', choix: ORDRES, app: 'arpege.ordre', clic: 'allume, éteint l’arpège' },
    { nom: 'OCTAVES', de: 1, a: 4, app: 'arpege.octaves', clic: 'revient à 1' },
    { nom: 'STEP', choix: VITESSES.map((q) => q[0]), app: 'arpege.pas', clic: 'revient à 1/16' },
    { nom: 'HUMANIZE', de: 0, a: 100, app: 'arpege.humain', clic: 'revient à 0' },
  ],
  donnees: [
    { cle: 'tenues', quoi: 'les notes tenues, dans l’ordre où elles ont été jouées', quand: 'à chaque note tenue ou lâchée' },
    { cle: 't', quoi: 'la position, pour le saut en cours', quand: 'message position' },
  ],
  repos: { v: [0, 2, 1, 15], tenues: [66, 73, 69], t: secondes(3.5) },
  tourne: { actif: 0, v: [2, 2, 1, 15], t: secondes(13.4) },
  boucle: 24,
};
// la grenouille, le ventre en (0, 0), tournée vers la droite : assise, puis en l'air. D'abord le corps, puis les pattes
const ASSISE = [[...bezier([-9, -3], [-7, -9], [-2, -11], [2, -12]), ...bezier([2, -12], [3, -16], [8, -16], [8, -12]), [12, -9], [11, -7], ...bezier([11, -7], [8, -6], [7, -5], [6, -3]), [-2, 0], [-9, 0], [-9, -3]], [[...bezier([-7, -6], [-2, -8], [1, -4], [-3, 0])], [[-8, 0], [1, 0]], [[6, -3], [5, 0], [8, 0]]], [5, -13]];
const EN_AIR = [[...bezier([-7, -1], [-4, -7], [0, -10], [3, -11]), ...bezier([3, -11], [4, -15], [9, -15], [9, -11]), [13, -8], [12, -6], ...bezier([12, -6], [8, -3], [0, 0], [-7, -1])], [[[-7, -1], [-11, -3], [-14, 2], [-17, 2]], [[-4, 0], [-8, 1], [-10, 6], [-13, 6]], [[7, -4], [10, -1], [13, -1]]], [6, -12]];
function grenouille(T, [corps, pattes, oeil], x, y, n, sens) {
  if (T.hd) { const l = (P) => P.map(([a, b]) => [x + a * sens, y + b]), vole = oeil[0] > 5; T.cacher(l(corps)); T.trait(l(corps), n); for (const p of pattes) T.trait(l(p.length > 4 ? p : souple(p, 14)), n); T.trait(l(vole ? bezier([12.6, -7], [11, -6.2], [9.4, -6.6], [8, -7.6], 12) : bezier([11.4, -8], [9.8, -7.4], [8.4, -7.8], [7, -9], 12)), n * 0.6); T.pt(...l([oeil])[0], n); return; }
  const la = (P) => P.map(([a, b]) => [grille(x) + a * sens, grille(y) + b]);
  T.cacher(la(corps)); T.trait(la(corps), n); for (const p of pattes) T.trait(la(p), n); T.pt(...la([oeil])[0], n);
}
/** Un nénuphar en haute définition : l'échancrure va jusqu'au cœur ; sur les octaves, un lotus. */
function feuille(T, x, y, r, n, fleur) {
  const h = Math.max(1.2, r * 0.3); T.trait([...arc(x, y, r, h, 0.13, 1), [x + r * 0.08, y - h * 0.1], arc(x, y, r, h, 0.13, 0.2)[0]], n); if (!fleur) return;
  const k = Math.min(1, r / 7), X = x - r * 0.44, Y = y - 0.4, p = (a, b) => [X + a * k, Y - b * k];
  T.cacher([p(-2.9, 3), p(-1, 1.6), p(-0.9, 3), p(0, 4.6), p(0.9, 3), p(1, 1.6), p(2.9, 3), p(2.2, 0.8), p(0, 0), p(-2.2, 0.8)]);
  for (const s of [-1, 1]) { T.trait(bezier(p(0, 0), p(s * 2.6, 0.2), p(s * 3.2, 1.8), p(s * 2.9, 3), 12), n); T.trait(bezier(p(s * 2.9, 3), p(s * 1.7, 2.7), p(s * 1.2, 2), p(s * 1, 1.4), 12), n); T.trait(bezier(p(0, 0), p(s * 1.6, 1.2), p(s * 1.2, 3.4), p(0, 4.6), 12), n); }
}
/** L'ordre des nénuphars, un tour entier. */
function suite(ordre, n, tenues, m) {
  const haut = Array.from({ length: n }, (_, i) => i);
  if (ordre === 1) return haut.reverse();
  if (ordre === 2) return n < 3 ? haut : [...haut, ...haut.slice(1, -1).reverse()];
  if (ordre === 3) { const r = []; let l = -1; for (let i = 0; i < 24; i++) { let q = Math.floor(hasard(i, 5) * n); if (q === l) q = (q + 1) % n; r.push(l = q); } return r; }
  if (ordre === 4) return Array.from({ length: n / m }, (_, i) => i * m);
  if (ordre === 5) return Array.from({ length: n / m }, (_, o) => tenues.map((q) => o * m + [...tenues].sort((a, b) => a - b).indexOf(q))).flat();
  return haut;
}

export function dessiner(T, { v, actif, tenues }, t) {
  const [ordre, octaves, vit, humain] = v, libre = actif < 0, m = tenues.length, n = m * octaves, duree = VITESSES[vit][1];
  const ecart = Math.min(27, 108 / Math.max(1, n - 1)), r = borne(ecart * 0.42, 2.6, 9), x0 = n > 1 ? 10 : 20;
  const place = (i) => [grille(x0 + i * ecart + (hasard(i, 1) - 0.5) * humain * 0.05), grille(44 - (i * ecart) / 9 + (hasard(i, 2) - 0.5) * humain * 0.09)];
  const S = suite(ordre, n, tenues, m), k = Math.floor(pas(t) / duree), u = pas(t) / duree - k, de = S[k % S.length], a = S[(k + 1) % S.length], la = (i) => (ordre === 4 ? Math.floor(i / m) === de / m : i === de);
  const A = place(de), B = place(a), hauteur = [13, 10, 8, 7, 5][vit], vol = borne((u - 0.35) / 0.65);
  const saut = (P, Q, f) => { const h = hauteur + Math.abs(Q[0] - P[0]) * 0.06; return [mel(P[0], Q[0], f), mel(P[1], Q[1], f) - 4 * h * f * (1 - f)]; };

  // les nénuphars : une feuille échancrée ; celui qui sonne fait un rond dans l'eau
  for (let i = 0; i < n; i++) {
    const [x, y] = place(i), joue = la(i), g = joue ? (i === de && vol === 0 ? 10 : 15) : actif === 1 || (actif === 3 && humain) ? 12 : libre ? 7 : 4;
    if (T.hd) { feuille(T, x, y, r, g, i % m === 0 && !(i === de && vol === 0)); if (joue && u < 0.8) T.trait(arc(x, y, r + 2 + u * 6, r * 0.3 + 1 + u * 2, 0.3, 0.7), (z) => 12 * (1 - u / 0.8) * Math.sin(Math.PI * z) ** 0.6); continue; }
    T.trait(arc(x, y, r, Math.max(1.2, r * 0.3), 0.1, 0.96), g);
    if (i % m === 0 && !(i === de && vol === 0)) { const c = r > 5 ? 2 : 0; T.trait([[x + c, y - 1], [x + c, y - 3]], g * 0.7); T.trait([[x + c - 1, y - 5], [x + c, y - 4], [x + c + 1, y - 5]], g); }
    if (joue && u < 0.55) T.trait(arc(x, y, r + 2 + u * 6, r * 0.3 + 1 + u * 2, 0.3, 0.7), 12 * (1 - u / 0.8));
  }
  // les trois sauts qui viennent
  for (let j = 0; j < 3; j++) { const P = place(S[(k + j) % S.length]), Q = place(S[(k + j + 1) % S.length]), N = Math.max(4, Math.round(Math.hypot(Q[0] - P[0], hauteur) / 3)); for (let i = 1; i < N; i++) { if (j === 0 && i / N < vol) continue; const [x, y] = saut(P, Q, i / N); T.pt(x, y - 2, (actif === 0 || actif === 2 ? 14 : libre ? 11 : 5) * [1, 0.65, 0.4][j]); } }
  const G = saut(A, B, vol), sens = B[0] >= A[0] ? 1 : -1; grenouille(T, vol > 0 && vol < 1 ? EN_AIR : ASSISE, G[0], G[1] - 1, libre || actif === 0 ? 15 : 9, sens);

  petitAuCentre(T, 16, 58, 'ORDER', grisMot(actif, 0)); const large = largeurFin(ORDRES[ordre], 3); T.cacher([[0, 0], [large + 2, 0], [large + 2, 14], [0, 14]]); fin(T, 1, 1, ORDRES[ordre], 3, grisNombre(actif, 0)); // au plus haut de son saut, elle passe derrière le mot
  [[1, String(octaves)], [2, VITESSES[vit][0]], [3, String(humain)]].forEach(([i, s]) => { petitAuCentre(T, 16 + i * 32, 49, i === 3 ? 'HUMAN' : FICHE.molettes[i].nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 55, s, 2, grisNombre(actif, i)); });
}

/** La pieuvre cachée : dans l'eau, la tête seule. Elle regarde sauter la grenouille, et plonge dès qu'elle approche. */
export function cachette(T, { v, tenues }, t, vie) {
  if (!vie) return; const [ordre, octaves, vit] = v, m = tenues.length, n = m * octaves, S = suite(ordre, n, tenues, m), p = pas(t) / VITESSES[vit][1], k = Math.floor(p), ecart = Math.min(27, 108 / Math.max(1, n - 1)), xg = mel(S[k % S.length], S[(k + 1) % S.length], borne((p - k - 0.35) / 0.65)) * ecart + 10;
  const x = 108, y = 26, peur = borne((Math.abs(xg - x) - 20) / 10), h = vie * peur; if (h > 0.08) mini(T, x, y, { pose: 'guette', r: 1.2 + 3.2 * h, du: -0.45, dv: 0 });
  T.trait(arc(x, y + 1, 6, 1.6, 0.3, 0.7), 9 * vie); T.trait([[x - 9, y], [x - 7, y]], 8 * vie); T.trait([[x + 7, y], [x + 9, y]], 8 * vie);
}
