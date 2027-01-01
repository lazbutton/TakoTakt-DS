// UN MOMENT, quand on passe à une piste de basse : la pieuvre joue de la contrebasse, bien plus grande qu'elle, qui sort
// de l'écran par le haut. Une main monte et descend le long du manche, à la hauteur de la note ; l'autre pince, et la
// corde vibre le temps qu'elle sonne.
import { bezier, borne, grille, mel, TOUR } from './toile.js';
import { bras, corps, onde, regard, souple } from './poulpe.js';
import { NOTES, pas } from './musique.js';
import { doux, enseigne, fiche, raccord, suivre } from './joue-piano.js';

export const FICHE = fiche('BASS', 'la pieuvre à la contrebasse', 'BASS', 'ACID', NOTES.BASS, 6.35, 11.3);
// la caisse, d'un côté : x depuis l'axe, y ; du manche jusqu'en bas
const FLANC = [...bezier([3, 20], [4, 24], [13, 23], [14, 30]), ...bezier([14, 30], [14, 36], [9, 36], [9, 40]), ...bezier([9, 40], [9, 44], [19, 44], [19, 53]), ...bezier([19, 53], [19, 60], [12, 63], [0, 63])];

export function dessiner(T, { piste, son, notes }, t) {
  const S = suivre(notes, t), temps = pas(t) / 4, b = Math.sin(temps * Math.PI), X = 97, haut = (n) => mel(17, 2, borne((n - 38) / 14)), doigt = mel(haut(S.ici.n), haut(S.apres.n), S.k);
  const C = { x: 58, y: 45 + (S.coup > 0.4 ? 1 : 0), r: 10, rot: 0.02 + 0.014 * b };
  // elle, un bras autour du manche
  const h = [C.x + 9, C.y + 6], jambe = onde([[C.x + 3, C.y], [C.x + 5.5, 62], h]);
  T.trait(doux(T, corps(C, raccord(T, C, -1, bras(C, -1, { sol: 62 })), raccord(T, C, 1, [...jambe, ...souple([h, [C.x + 14, C.y - 2], [C.x + 19, C.y - 17], [X - 11, mel(C.y - 25, doigt, 0.5)], T.hd ? [X + 0.4, doigt] : [X - 4, doigt + 1]]).slice(1)]))), 15);
  regard(T, C, S.coup > 0.5 ? 'clos' : 'ouverts', { du: 2.5, dv: (17 - doigt) * 0.12 - 0.5 });
  // l'instrument
  const caisse = [...FLANC.map(([x, y]) => [X - x, y]), ...[...FLANC].reverse().map(([x, y]) => [X + x, y])]; T.cacher(caisse);
  T.trait(T.hd ? doux(T, caisse) : caisse, 9); for (const s of [-1, 1]) { T.trait([[X + s * 3, 0], [X + s * 3, 20]], 9); if (T.hd) { T.trait(bezier([X + s * 8.6, 45], [X + s * 5.4, 46.6], [X + s * 9.4, 49.8], [X + s * 6, 51.8], 24), 7); T.rond(X + s * 8.6, 45, 0.25, 7); T.rond(X + s * 6, 51.8, 0.25, 7); } else T.trait(souple([[X + s * 9, 45], [X + s * 7, 47], [X + s * 8, 50], [X + s * 6, 52]]), 6); }
  T.trait([[X - 4, 51], [X + 4, 51]], 9); T.trait([[X - 1, 55], [X - 2, 60], [X + 2, 60], [X + 1, 55]], 6);
  // la corde : du doigt au chevalet, un ventre qui s'éteint
  const amp = S.tenue ? 3.2 * Math.exp(-S.ici.age * 0.35) * (0.6 + 0.4 * S.ici.f) : 0;
  T.trait([[X, 0], [X, grille(doigt)]], 6); for (const s of amp > 0.6 ? [-1, 1] : [0]) T.trait(Array.from({ length: 25 }, (_, i) => [X + s * amp * Math.sin((i / 24) * TOUR / 2), mel(doigt, 51, i / 24)]), amp > 0.6 ? 14 : 8);
  // les bouts des bras passent devant : le doigt sur le manche, la main qui pince
  if (!T.hd) T.trait([[X - 5, doigt + 1], [X + 1, doigt]], 15);
  const tire = Math.max(0, Math.exp(-S.ici.age * 2.2) - 0.05) * 6 - 2.5 * borne(1 - S.dans / 0.8), M = [X + 1 - tire * 0.4 + (S.tenue ? 3 : 0), 41 + tire * 0.5];
  T.trait(doux(T, souple([[C.x + 9, C.y + 6], [C.x + 13, C.y + 13], [X - 17, C.y + 12], [X - 8, 40], M])), 15);
  enseigne(T, 1, 1, piste, son, { max: 76, large: 44 });
}
