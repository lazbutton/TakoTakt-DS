// UN MOMENT, quand on passe à une nappe ou à des cordes : la pieuvre joue du violon. L'archet met toute la note à
// traverser les cordes, une fois en tirant, une fois en poussant ; elle penche la tête sur l'instrument et ferme les yeux.
import { arc, bezier, lisse, mel } from './toile.js';
import { bras, corps, regard, souple } from './poulpe.js';
import { pas } from './musique.js';
import { doux, enseigne, fiche, raccord, suivre } from './joue-piano.js';

export const FICHE = fiche('STRINGS', 'la pieuvre au violon', 'STRINGS', 'VELOURS', [{ p: 0, n: 66, l: 7.6, f: 0.8 }, { p: 8, n: 73, l: 3.6, f: 0.9 }, { p: 12, n: 69, l: 3.6, f: 0.7 }], 2.4, 9.6);

export function dessiner(T, { piste, son, notes }, t) {
  const N = [...notes].sort((a, b) => a.p - b.p), S = suivre(N, t), rang = N.findIndex((q) => q.p === S.ici.p), tire = rang % 2 ? 1 : -1, part = lisse(Math.min(1, S.ici.age / S.ici.l));
  const b = Math.sin((pas(t) / 16) * 2 * Math.PI), C = { x: 101, y: 44, r: 13, rot: -0.035 + 0.012 * b };
  // le violon, du menton à la volute : `u` le long du manche, `w` en travers
  const a = Math.PI + 0.13 + 0.03 * b, c = Math.cos(a), s = Math.sin(a), O = [87, 40], P = ([u, w]) => [O[0] + u * c - w * s, O[1] + u * s + w * c], tr = (L, n) => T.trait(L.map(P), n);
  const flanc = [...bezier([0, 0], [0, 6], [2, 9], [8, 9]), ...bezier([8, 9], [13, 9], [12, 5], [15, 5]), ...bezier([15, 5], [18, 5], [17, 7.5], [22, 7.5]), ...bezier([22, 7.5], [27, 7.5], [28, 4], [28, 1.5])], caisse = [...flanc, ...[...flanc].reverse().map(([u, w]) => [u, -w])];
  T.trait(doux(T, corps(C, [], raccord(T, C, 1, bras(C, 1, { sol: 63 })))), 15); if (!T.hd) T.trait([[C.x - 3.5, C.y], ...bezier([C.x - 3.5, C.y], [C.x - 3.5, 58], [C.x - 6, 63], [C.x - 8, 63])], 15);
  T.cacher(caisse.map(P)); tr(caisse, 11); tr([[28, -1.8], [52, -1.4]], 11); tr([[28, 1.8], [52, 1.4]], 11); tr(arc(54, 0, 2.4), 11); tr([[14, -3], [14, 3]], 11);
  for (const w of [-1, 1]) tr(T.hd ? bezier([8.6, w * 3.6], [10.6, w * 5], [12.4, w * 2.2], [14.6, w * 3.2]) : [[11, w * 5.5], [17, w * 3.5]], 6);
  // la corde vibre sous l'archet
  tr([[6, 0], [27, 0]], S.tenue ? 9 : 6);
  regard(T, C, S.tenue ? 'clos' : 'ouverts', { du: -0.5, dv: 0.5 });
  // la main du manche : son doigt est la note
  const u = (n) => mel(47, 31, Math.min(1, Math.max(0, (n - 62) / 16))), D = P([mel(u(S.ici.n), u(S.apres.n), S.k), -2]);
  if (T.hd) T.trait(doux(T, raccord(T, C, -1, bras(C, -1, { sol: 63, main: D, coude: 15 }))), 15);
  else T.trait(souple([[C.x - 11, C.y + 10], [C.x - 22, C.y + 17], [mel(C.x - 22, D[0], 0.55), 61], [D[0] + 2, D[1] + 9], D]), 15); if (!T.hd) T.trait([[C.x - 8, 63], [C.x - 11, C.y + 10]], 15);
  // l'archet, en travers des cordes ; le bras qui le mène passe par-dessus la tête
  const z = tire * mel(-12, 12, part), A = 0.32, d = [Math.sin(A), -Math.cos(A)], M = P([20, 0]), au = (q, e = 0) => [M[0] + d[0] * (q + z) + d[1] * -e, M[1] + d[1] * (q + z) + d[0] * e];
  T.trait([au(-22), au(24)], 14); T.trait([au(-22), au(-21, 2), au(-17, 2)], 10);
  T.trait(doux(T, souple([[C.x - 3.5, C.y + (T.hd ? 1.5 : 4)], [C.x - 12, C.y + (T.hd ? 4.4 : 6)], [au(-20)[0] + 9, au(-20)[1] + 3], au(-20, 1)])), 15);
  enseigne(T, 1, 1, piste, son, { max: 68, r: 3 });
}
