// AU REPOS : un pot, tout seul. Le couvercle se soulève : deux yeux. Un bras en sort, tâte le sol, attrape une bille et la rentre.
// Elle sort la tête, nous voit, replonge. Puis le pot se lève sur ses bras, et s'en va sur la pointe des pieds.
import { arc, borne, grille, lisse, mel } from './toile.js';
import { regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, B = 224;
export const FICHE = {
  titre: 'AU REPOS', figure: 'la pieuvre se cache dans un pot',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [{ cle: 'place', quoi: 'où le pot se pose, de −1 à 1, au hasard à chaque arrêt', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], place: 0, t: secondes(38) }, tourne: { t: secondes(126) }, boucle: B,
};
const cle = (u, K) => { let i = 1; while (i < K.length - 1 && u > K[i][0]) i++; const [a, p] = K[i - 1], [b, q] = K[i]; return mel(p, q, lisse((u - a) / (b - a))); };
/** Le pot, autour de son bord : un col, une panse, un pied. */
const COTE = [[10, 0], [8, 3], [9, 7], [15, 14], [15, 21], [10, 29], [8, 31]];

export function dessiner(T, { place = 0 }, t) {
  const p = ((pas(t) % B) + B) % B, X0 = 58 + Math.round(place * 22);
  // il part par la droite, et revient par la gauche
  const va = cle(p, [[152, 0], [184, 1]]), vient = cle(p, [[186, 0], [220, 1]]), marche = (va > 0 && va < 1) || (vient > 0 && vient < 1), X = p < 185 ? mel(X0, 150, va) : mel(-22, X0, vient);
  const debout = cle(p, [[144, 0], [150, 1], [217, 1], [221, 0]]), pied = p * 0.5 * Math.PI, Y = 31 - 5 * debout - (marche ? Math.abs(Math.sin(pied)) * 1.4 : 0), rot = marche ? 0.018 * Math.sin(pied) : 0;
  const c = Math.cos(rot * 2 * Math.PI), s = Math.sin(rot * 2 * Math.PI), M = ([u, v]) => [X + u * c - (v - 31) * s, Y + 31 + u * s + (v - 31) * c];
  T.trait([[0, 63], [127, 63]], 3);
  // les bras qui marchent, sous le pot
  if (debout > 0.02) for (let i = 0; i < 4; i++) { const w = Math.sin(pied + (i % 2) * Math.PI), x = X + [-7, -2.5, 2.5, 7][i], y = Y + 31, bas = Math.min(62, 62 - Math.max(0, w) * 2.6 * (marche ? 1 : 0)); T.trait(souple([[x, y], [x + 1 + w, (y + bas) / 2], [x - w * 1.6, bas], [x - w * 1.6 + 2, bas]]), 11 * debout); }
  // ce qui en sort : la tête, plus ou moins
  const sort = cle(p, [[18, 0], [22, 5], [58, 5], [60, 0], [104, 0], [110, 6], [116, 6], [122, 25], [134, 25], [136, 0]]), surprise = p > 128 && p < 137;
  const fond = [...arc(X, Y, 10, 2.6, 0.75, 1.25)].map(([x, y]) => M([x - X, y - Y])), avant = arc(0, 0, 10, 2.6, 0.75, 0.25).map(M);
  const flanc = (k) => souple(COTE.map(([u, v]) => M([k * u, v])), 6), pot = [...flanc(-1), ...flanc(1).reverse()];
  T.trait(fond, 6);
  if (sort > 0.3) {
    const C = { x: X, y: Y + 26 - sort, r: 8.4, ex: 0.96 }, h = tete(C).filter(([, y]) => y < Y + 2.2); if (h.length > 2 && !(T.hd && sort < 7)) { T.cacher([...h, h[0]]); T.trait(h, 11); }
    const du = p < 60 ? cle(p, [[26, 0], [30, -2.4], [38, -2.4], [42, 2.4], [50, 2.4], [54, 0]]) : cle(p, [[110, 0], [113, 2], [116, 2], [120, -2], [125, -2], [128, 0]]), clos = Math.abs(p - 34) < 0.7 || Math.abs(p - 46) < 0.7 || Math.abs(p - 126) < 0.7;
    if (sort > 12) regard(T, C, clos ? 'clos' : surprise ? 'surpris' : 'ouverts', { du, dv: 1, n: 15 });
    else { const y = grille(Y - sort + 1.4); for (const k of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = clos ? 1 : 0; j < 2; j++) if (y + j < Y + 1) T.pt(grille(X + k * 3.4 + du * 0.8) + i, y + j, 15); }
  }
  // un bras sort par-dessus le bord, tâte, trouve la bille, la rentre
  const bras = cle(p, [[64, 0], [74, 1], [92, 1], [101, 0]]), pris = p > 89, bille = [X0 + 31, 61], tate = p > 74 && p < 89 ? 4 * Math.sin((p - 74) * 0.75) * (1 - (p - 74) / 15) : 0, main = [mel(X + 5, bille[0] - 1 + tate, bras), mel(Y + 1, 59.5 - Math.abs(tate) * 0.5, bras ** 1.4)];
  T.cacher(T.hd ? [...avant].reverse().concat(pot) : pot); T.trait(pot, 8); T.trait(avant, 8); T.trait([M([-8, 31]), M([8, 31])], 8);
  T.trait(souple([[-13.6, 13], [-7, 15], [0, 15.6], [7, 15], [13.6, 13]].map(M)), 4);
  if (bras > 0.02) T.trait(souple([M(T.hd ? [9.4, 0.4] : [4, 1]), [mel(X + (T.hd ? 10 : 6), X + (T.hd ? 14 : 11), bras), Y - (T.hd ? 3 : 6) * borne(bras * 3)], [mel(X + (T.hd ? 11 : 7), X + 20, bras), Y - 2 + 14 * bras], [mel(X + 6, main[0] - 7, bras), mel(Y, 56, bras)], main], T.hd ? 16 : 8), 11);
  if (p < 101 || p > 219) { const [x, y] = pris && p < 101 ? [main[0] + 1, main[1] + 1] : bille; T.rond(x, y, 1, 9 * (p > 219 ? (p - 219) / 5 : 1)); }
  // le couvercle : elle le porte sur la tête, puis il glisse
  const L = Math.max(Math.min(sort, 6), sort - 5), tremble = p > 12 && p < 18 ? Math.sin(p * 9) * 0.5 : 0; const yc = Y - L - 1.5 - tremble, cv = arc(X, yc, 9.5, 3, 0.75, 1.25).concat([[X - 9.5, yc]]);
  T.cacher(cv); T.trait(cv.map(([x, y]) => M([x - X, y - Y])), 8); const b = M([0, yc - 4 - Y]); T.rond(b[0], b[1], 1, 8);
}
