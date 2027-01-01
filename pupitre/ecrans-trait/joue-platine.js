// UN MOMENT, quand on passe à une piste de samples : la pieuvre gratte un disque. Il est énorme, vu d'en haut, coupé par
// le bord ; un bras dessus le pousse et le retient à chaque note, l'autre ouvre et ferme le fader.
import { arc, lisse, sur } from './toile.js';
import { bras, corps, regard } from './poulpe.js';
import { pas } from './musique.js';
import { doux, enseigne, fiche, raccord, suivre } from './joue-piano.js';

export const FICHE = fiche('SAMPLES', 'la pieuvre à la platine', 'SAMPLES', 'CUTS', [{ p: 0, n: 60, l: 3, f: 1 }, { p: 4, n: 60, l: 1, f: 0.7 }, { p: 5.5, n: 60, l: 1, f: 0.8 }, { p: 7, n: 60, l: 1, f: 0.7 }, { p: 8, n: 60, l: 4, f: 1 }, { p: 13, n: 60, l: 1, f: 0.8 }, { p: 14.5, n: 60, l: 1.2, f: 0.9 }], 7.4, 13.3);

export function dessiner(T, { piste, son, notes }, t) {
  const S = suivre(notes, t, 0.8), court = S.ici.l < 2, D = [98, 40], R = 34;
  // l'angle du disque : il avance pendant une note longue, va et vient sur une courte
  const a = court ? Math.sin(Math.min(1, S.ici.age / S.ici.l) * Math.PI) * 0.09 : lisse(Math.min(1, S.ici.age / S.ici.l)) * 0.12 - 0.12 * S.k;
  for (const [r, n] of [[R, 13], [R - 6, 4], [R - 11, 4], [R - 16, 4], [10, 9], [1.5, 13]]) T.trait(arc(...D, r), n);
  // la lumière sur les sillons ne bouge pas, l'étiquette tourne
  for (const d of [0.09, 0.59]) for (const r of [R - 3, R - 8, R - 13, R - 18]) T.trait(arc(...D, r, r, d - 0.025, d + 0.025), 7);
  T.trait([sur(...D, 4, a * 3 + 0.1), sur(...D, 10, a * 3 + 0.1)], 15);
  // elle, au bord ; sa main est posée sur le disque et tourne avec lui
  const C = { x: 38, y: 46, r: 11, rot: 0.02 + a * 0.25 }, M = sur(...D, R - 11, 0.76 + a), F = [8, S.tenue ? 45 : 53];
  T.trait([[8, 40], [8, 60]], 7);
  const P = doux(T, corps(C, raccord(T, C, -1, bras(C, -1, { sol: 62, main: [F[0] + 4, F[1]], coude: 3 })), raccord(T, C, 1, bras(C, 1, { sol: 62, main: M, coude: -4 }))));
  T.trait(P, 15); T.trait([M, sur(...D, R - 15, 0.775 + a)], 15); regard(T, C, court && S.tenue ? 'effort' : 'ouverts', { du: 2.4, dv: -0.5 });
  T.trait([[4, F[1] - 1], [12, F[1] - 1], [12, F[1] + 1], [4, F[1] + 1], [4, F[1] - 1]], 14);
  enseigne(T, 1, 1, piste, son, { max: 72, r: 3, large: 25 });
}
