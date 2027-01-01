// UN MOMENT, quand on passe à une mélodie : la pieuvre joue de la trompette, vue de tout près, le pavillon vers le ciel.
// Elle n'a pas de bouche : elle souffle les yeux plissés, ses joues se gonflent, et chaque note sort en ronds. Les trois
// pistons sont ses doigtés.
import { arc, bezier } from './toile.js';
import { regard, souple, tete } from './poulpe.js';
import { NOTES, pas } from './musique.js';
import { doux, enseigne, fiche, suivre } from './joue-piano.js';

export const FICHE = fiche('LEAD', 'la pieuvre à la trompette', 'MELODY', 'SIFFLEUR', NOTES.MELODY, 1.2, 8.2);

export function dessiner(T, { piste, son, notes }, t) {
  const S = suivre(notes, t), fort = S.tenue ? S.ici.f * (0.6 + 0.4 * Math.exp(-S.ici.age)) : 0, b = Math.sin((pas(t) / 8) * Math.PI);
  // la trompette, dans son repère : le long du tuyau, puis en travers ; elle se lève quand elle sonne
  const a = -0.34 - 0.1 * fort - 0.015 * b, c = Math.cos(a), s = Math.sin(a), O = [37, 42], P = (u, w) => [O[0] + u * c - w * s, O[1] + u * s + w * c], tr = (L, n) => T.trait(L.map(([u, w]) => P(u, w)), n);
  const C = { x: 20, y: 70, r: 18, rot: -0.02 - 0.02 * fort, ex: 1 + 0.07 * fort };
  T.trait(doux(T, tete(C)), 15); regard(T, C, S.tenue ? 'effort' : 'ouverts', { du: 1.5, dv: 1 });
  // le tuyau, la coulisse, le pavillon
  tr([[0, -1.5], [0, 1.5]], 12); tr([[0, 0], [44, 0]], 11);
  tr([[12, 0], ...bezier([12, 0], [6, 1], [6, 8], [12, 8]), ...bezier([35, 8], [42, 8], [42, 1], [37, 0])], 9);
  const j = T.hd ? 0 : 1; tr(bezier([44, -j], [54, -1.5], [60, -4], [63, -11]), 13); tr(bezier([44, j], [54, 1.5], [60, 4], [63, 11]), 13); if (T.hd) T.cacher(arc(63, 0, 2.6, 11).map(([u, w]) => P(u, w))); tr(arc(63, 0, 2.6, 11), 13);
  // les pistons : le doigté de la note, et le bras qui les tient
  const doigte = [0, 5, 3, 6, 4, 1, 2][S.ici.n % 7] || 2, H = [0, 1, 2].map((i) => (S.tenue && doigte & (1 << i) ? -2.5 : -6));
  for (let i = 0; i < 3; i++) { const u = 20 + i * 5; tr([[u, 8], [u, H[i]]], 8); tr([[u - 1.4, H[i]], [u + 1.4, H[i]]], 15); }
  const M = P(29, Math.max(...H) - 4);
  T.trait(doux(T, souple([[47, 66], [43, 57], [49, 50], P(12, 8), P(9, -4), P(14, -13), P(21, -13), M])), 15);
  // les notes : des ronds qui montent du pavillon
  for (const q of notes) { const age = (((pas(t) - q.p) % 16) + 16) % 16; if (age > 3.2) continue; for (const d of [0, 0.7]) { const u = (age - d) / 2.5, r = 7 + 7 * u; if (u > 0 && u < 1) tr(arc(66 + 15 * u, 0, r * 0.35, r, 0.05, 0.45), 15 * q.f * (1 - u) ** 0.7); } }
  enseigne(T, 126, 41, piste, son, { r: 3, max: 60, droite: true, bas: 13 });
}
