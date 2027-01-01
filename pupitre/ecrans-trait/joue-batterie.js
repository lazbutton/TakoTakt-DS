// UN MOMENT, quand on passe à la batterie : la pieuvre derrière ses fûts, vus de face. Huit bras, huit fûts : chacun a
// sa baguette, et chaque coup est le vrai. La grosse caisse porte le nom du kit, comme celle d'un groupe.
import { arc, bezier, borne, grille, mel } from './toile.js';
import { bref, petitAuCentre } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { FUTS, frappe, pas, prochaine, secondes } from './musique.js';
import { doux, enseigne } from './joue-piano.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'TRACK · DRUMS', figure: 'la pieuvre à la batterie', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'piste', quoi: 'le nom de la piste où l’on arrive', quand: 'quand on en change' }, { cle: 'son', quoi: 'le nom du kit', quand: 'quand on en change' }, { cle: 'coups', quoi: 'les coups de chaque fût : le motif', quand: 'quand on en change' }, { cle: 't', quoi: 'la position du morceau', quand: 'message position' }],
  repos: { v: [0, 0, 0, 0], piste: 'DRUMS', son: 'TEK', t: secondes(4.35) }, tourne: { t: secondes(14.4) }, boucle: 16,
};
// où est chaque fût : [x, y, demi-largeur, hauteur (0 : une cymbale)] ; dans l'ordre KICK SNARE HAT OPEN CLAP TOM PERC RIDE
const PLACE = [[76, 48, 14, 0], [47, 47, 9, 7], [26, 40, 8, 0], [39, 25, 9, 0], [58, 35, 3, 3], [97, 36, 7, 7], [110, 48, 8, 8], [118, 26, 9, 0]], SOL = 62;
// de gauche à droite, quel bras frappe quoi
const ORDRE = [2, 3, 1, 4, 0, 5, 6, 7];

export function dessiner(T, { piste, son }, t) {
  const F = FUTS.map((_, f) => { const c = frappe(f, t), q = prochaine(f, t); return { a: c.age, f: c.force, h: c.force * Math.exp(-c.age * 1.2), leve: borne(1 - q.dans / 1.2) * (q.dans > 0.25 ? 1 : q.dans / 0.25) }; });
  const b = Math.sin((pas(t) / 8) * Math.PI), C = { x: 76, y: 33 + grille(F[0].h * 1.6), r: 10, rot: 0.02 * b };
  const g = (f) => 6 + 9 * F[f].h;
  // elle est derrière : la tête d'abord, les fûts devant
  T.trait(tete(C), 15); regard(T, C, F[1].h > 0.5 ? 'clos' : 'ouverts', { dv: -1.5, du: 0.8 * b });
  const futs = (f) => {
    const [x, y, w, h] = PLACE[f], n = g(f);
    if (f === 4) { const F = [[x - 3, y], [x + 3, y], [x + 3, y + 3], [x - 3, y + 3], [x - 3, y]]; T.cacher(F); T.trait(F, n); return; }
    if (f === 0) { T.cacher(arc(x, y, 14)); T.trait(arc(x, y, 14), n); if (F[0].h > 0.3) T.trait(arc(x, y, 11.5 + 1.5 * (1 - F[0].h)), 10 * F[0].h); for (const s of [-1, 1]) T.trait([[x + s * 13, y + 7], [x + s * 17, SOL]], 7); return; }
    if (h) { const P = [...arc(x, y, w, 2, 0.25, -0.25), [x - w, y + h], ...arc(x, y + h, w, 2, 0.75, 0.25), [x + w, y]]; T.cacher(P); T.cacher(arc(x, y, w, 2)); T.trait(P, n); T.trait(arc(x, y, w, 2, 0.25, 0.75), n); if (f === 1 || f === 6) for (const s of [-1, 1]) T.trait([[x + s * (w - 3), y + h + 2], [x + s * (w - 1), SOL]], 5); return; }
    const p = F[f].h * 2 * Math.sin(F[f].a * 5) * (x < 76 ? 1 : -1), L = f === 2 ? [0, 2] : [0]; T.trait([[x, y + 1], [x, SOL]], 5); T.trait([[x - 3, SOL], [x + 3, SOL]], 5); if (T.hd) { for (const d of L) { const s = d ? -1 : 1, Q = (a, b) => [x + a, y + d - (a * p) / w + b]; T.trait([...bezier(Q(-w, 0), Q(-w * 0.55, -0.7 * s), Q(-w * 0.3, -0.9 * s), Q(-1.6, -1 * s)), ...bezier(Q(-1.6, -1 * s), Q(-1, -2 * s), Q(1, -2 * s), Q(1.6, -1 * s)), ...bezier(Q(1.6, -1 * s), Q(w * 0.3, -0.9 * s), Q(w * 0.55, -0.7 * s), Q(w, 0))], n); } } else for (const d of L) T.trait([[x - w, y + d + p], [x, y + d - 1], [x + w, y + d - p]], n);
  };
  [3, 7, 5, 4, 2, 6, 1, 0].forEach(futs);
  // les bras : la main au-dessus de son fût, une baguette au bout ; elle se lève avant le coup
  const mains = ORDRE.map((f) => { const [x, y, w, h] = PLACE[f], haut = 5 + 5 * F[f].leve - 4 * F[f].h, d = x < 76 ? 1 : x > 76 ? -1 : 0; return f === 0 ? [x + 4, y - 15 - haut * 0.3] : [x + d * (w * 0.6 + 3), y - (h ? 2 : 1) - haut]; });
  mains.forEach((M, i) => {
    const f = ORDRE[i]; if (f === 0) return; const [x, y] = PLACE[f], q = i < 4 ? 3 - i : i - 5, c = i < 4 ? -1 : 1, A = [C.x + c * 3, C.y + 1], E = [C.x + c * (6 + q), C.y + 4 - q * 1.2], d = x < 76 ? -1 : 1, vif = Math.max(F[f].h, F[f].leve * 0.6);
    if (T.hd) { const h = { 3: 3, 2: 2, 4: 1, 1: 0, 7: 3, 5: 1.4, 6: 0 }[f], s = C.y - 0.4 - h * 1.9; T.trait(doux(T, souple([[C.x + c * 3, s], [mel(C.x, M[0], 0.42), Math.min(mel(s, M[1], 0.42), M[1] + 3) - 3.4 - h * 0.5], [mel(C.x, M[0], 0.76), mel(s, M[1], 0.8) - 3.2 - h * 0.5], M], 14)), 12 + 3 * vif); } else T.trait(souple([A, E, [mel(E[0], M[0], 0.55), Math.min(mel(E[1], M[1], 0.55), M[1] + 2) - 5], M]), 12 + 3 * vif); const bas = 1 - F[f].leve; T.trait([M, [x - d * 1, y - 1 - (1 - F[f].h) * 5 * (1 - bas * 0.3)]], 15 * (0.55 + 0.45 * vif));
    if (F[f].a < 0.9 && F[f].h > 0.2) for (const s of [-1, 1]) T.trait([[x + s * 3, y - 4 - F[f].a * 3], [x + s * 5, y - 6 - F[f].a * 3]], 13 * F[f].h);
  });
  if (T.hd) { T.cacher(tete(C)); T.trait(arc(76, 48, 14, 14, -0.12, 0.12), g(0)); T.trait(doux(T, tete(C)), 15); regard(T, C, F[1].h > 0.5 ? 'clos' : 'ouverts', { dv: -1.5, du: 0.8 * b }); }
  petitAuCentre(T, 76, 46, bref(son, 21), 15);
  enseigne(T, 1, 1, piste, '', { max: 58, r: 3 });
}
