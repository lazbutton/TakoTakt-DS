// LA SCÈNE VERSE, AVEC ELLE : elle est partie, son baluchon sur l'épaule. Elle entre par la gauche, un pas par temps ; le
// baluchon se balance derrière elle. Arrivée à sa place, elle s'arrête, et nous regarde.
import { arc, bezier, borne, lisse, mel } from './toile.js';
import { finADroite, largeurFin } from './lettres.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 59;
export const FICHE = {
  titre: 'SCENE · VERSE', figure: 'la pieuvre et son baluchon',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (un pas par temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'VERSE', t: secondes(29) }, tourne: { t: secondes(18.4) }, boucle: 32,
};
export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, marche = 1 - lisse((p - 22) / 2), w = Math.sin((p / 8) * 2 * Math.PI), q = Math.cos((p / 8) * 2 * Math.PI), b = p % 4;
  // le sol, et ce qui y pousse
  T.trait(T.hd ? [[-1, SOL], [129, SOL]] : [[0, SOL], [127, SOL]], 8); for (const [x, h] of [[72, 3], [75, 5], [78, 2], [104, 4], [107, 2], [8, 3], [11, 4]]) T.trait(T.hd ? bezier([x, SOL], [x, SOL - h * 0.5], [x + 0.2, SOL - h * 0.8], [x + (h > 3 ? 1.6 : 0.9), SOL - h - 0.3], 8) : [[x, SOL], [x + (h > 3 ? 1 : 0), SOL - h]], 6);
  const x = mel(-10, 36, borne(p / 23) + 0.012 * Math.sin((p / 4) * 2 * Math.PI) * marche), y = 43 - marche * Math.abs(q) * 1.6 + (1 - marche) * Math.exp(-b) * 1.2, C = { x, y, r: 11, rot: 0.02 * marche + 0.012 * w * marche };
  // le bâton, sur son épaule ; au bout, le baluchon, en retard sur ses pas
  const main = [x + 15, y + 2], bout = [x - 21, y - 14], tire = marche * Math.sin((p / 4) * 2 * Math.PI - 1.2) * 1.6 + (1 - marche) * Math.sin((p - 23) * 0.8) * 2 * Math.exp(-(p - 23) * 0.3), sac = [bout[0] + tire, bout[1] + 8];
  if (T.hd) {
    // un vrai baluchon : le tissu se resserre au nœud, deux oreilles, trois pois
    const [a, b] = bout, [u, v] = sac, P = [...bezier([a, b], [mel(a, u, 0.3) - 0.6, b + 2.6], [u - 6.6, v - 5.5], [u - 6.3, v + 0.6], 14), ...bezier([u - 6.3, v + 0.6], [u - 6, v + 7.4], [u + 6, v + 7.4], [u + 6.3, v + 0.6], 16), ...bezier([u + 6.3, v + 0.6], [u + 6.6, v - 5.5], [mel(a, u, 0.3) + 0.6, b + 2.6], [a, b], 14)]; T.cacher(P); T.trait(P, 11);
    for (const s of [-1, 1]) T.trait([...bezier([a, b], [a + s * 1.4, b - 3.8], [a + s * 4.6, b - 4.6], [a + s * 4.3, b - 2.2], 10), ...bezier([a + s * 4.3, b - 2.2], [a + s * 4, b - 0.8], [a + s * 1.6, b + 0.2], [a, b], 8)], 11);
    for (const [i, j] of [[-2.6, 0.4], [1.8, -0.8], [0.6, 3]]) T.trait([[u + i, v + j], [u + i, v + j + 0.02]], 7, { e: 2 });
  } else {
  const S = [...arc(sac[0], sac[1], 6, 5.5, 0.06, 0.94), bout]; T.cacher(S); T.trait([bout, ...S], 11); T.trait([[bout[0] - 4, bout[1] - 2], bout, [bout[0] + 2, bout[1] - 4]], 11);
  }
  // ses pieds, l'un après l'autre
  const pied = (s) => ({ sol: SOL - 1 - marche * Math.max(0, s * q) * 3.4, pied: marche * s * w * 3 });
  pieuvre(T, C, { g: pied(-1), d: { ...pied(1), main, coude: 2 }, humeur: p > 25.4 && p < 26.2 ? 'clos' : 'ouverts', du: marche * 2.5, dv: (1 - marche) * 0.5, cache: true });
  T.trait([[main[0] + 2, main[1] + 0.9], [bout[0] - 2, bout[1] - 0.9]], 10);
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 62 : 66)) ?? 2; finADroite(T, 125, 30 - 2 * R, nom, R, 15);
}
