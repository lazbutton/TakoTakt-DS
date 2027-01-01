// UNE ANNONCE, quand la boucle s'allume : la pieuvre fait tourner un cerceau autour d'elle, un tour par mesure.
import { arc, borne, lisse, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 97;
export const FICHE = {
  titre: 'MOMENT · LOOP', figure: 'la pieuvre et son cerceau',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'mesures', quoi: 'la longueur de la boucle, en mesures (0 : on l’éteint, le cerceau tombe)', quand: 'au début' }, { cle: 't', quoi: 'la position dans la mesure', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], mesures: 4, t: secondes(1.5) }, tourne: { mesures: 0, t: secondes(10) }, boucle: 16,
};
export function dessiner(T, { mesures }, t) {
  const k = pas(t) / 16, tourne = mesures > 0, h = tourne ? Math.sin(k * TOUR * 2) : 0, o = tourne ? Math.cos(k * TOUR * 2) : 0;
  // les hanches vont d'un côté, la tête de l'autre ; le cerceau penche avec elles
  const cx = X - h * 3.5, cy = tourne ? 47 : 58, rx = 25, ry = tourne ? 5.5 : 4, rot = tourne ? 0.028 * o : 0, C = { x: X + h * 2.5, y: 43, r: 10.5, rot: -0.028 * h };
  T.trait(arc(cx, cy, rx, ry, 0.75, 1.25, rot), 7);
  pieuvre(T, C, { sol: 60, cache: true, g: { main: [X - 19, 11 - 3 * h], coude: 2 }, d: { main: [X + 19, 11 + 3 * h], coude: 2 }, humeur: tourne ? 'ouverts' : 'ouverts', du: tourne ? h : 0, dv: tourne ? 0 : -3 });
  const D = arc(cx, cy, rx, ry, 0.25, 0.75, rot); T.trait(D, 0); T.trait(D, 13);
  // un point brillant court dessus : où en est la boucle
  if (tourne) { const q = (k * 1) % 1, P = arc(cx, cy, rx, ry, 0, 1, rot), a = P[Math.floor(q * (P.length - 1))], devant = q > 0.25 && q < 0.75; if (T.hd) { const b = arc(cx, cy, rx, ry, q, q + 1e-4, rot)[0]; T.trait([b, [b[0] + 0.01, b[1]]], devant ? 15 : 10, { e: devant ? 3.2 : 2.8 }); } else for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) T.pt(a[0] + i, a[1] + j, devant ? 15 : 9); }
  fin(T, 3, 18, 'LOOP', 5, tourne ? 15 : 8); petit(T, 4, 45, tourne ? `${mesures} BARS` : 'OFF', tourne ? 8 : 15);
}
