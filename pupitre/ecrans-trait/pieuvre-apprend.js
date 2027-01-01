// UN MOMENT, tant qu'on apprend un réglage à une molette : la pieuvre, de tout près, en tient une au bout d'un bras et la
// tourne ; ses yeux ne la quittent pas. Dessous, ce que la molette mènera.
import { arc, grille, sur } from './toile.js';
import { fin, petit } from './lettres.js';
import { adoucir, souple, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'MOMENT · LEARN', figure: 'la pieuvre de près, une molette au bout d’un bras',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'cible', quoi: 'ce que la molette va mener', quand: 'quand on commence' }],
  repos: { v: [0, 0, 0, 0], cible: 'CUTOFF', t: secondes(2.6) }, tourne: { cible: 'REVERB', t: secondes(9.4) }, boucle: 16,
};
export function dessiner(T, { cible }, t) {
  const p = pas(t) % 16, a = Math.sin((p / 8) * 2 * Math.PI), y = 17 + grille(Math.sin((p / 16) * 2 * Math.PI)), M = [86, y], R = 9;
  const C = { x: 19, y: 92, r: 29, rot: 0.008 * a, ey: 1.02 };
  T.trait(tete(C, T.hd ? 60 : 12), 15);
  // ses yeux suivent la molette ; elle cligne une fois
  const o = p > 11.5 && p < 12.1 ? 0 : 1; yeux(T, C, { l: 4, ecart: 4.4, du: 2.6 + 0.4 * a, dv: 3 + (17 - y) * 0.3, og: o, od: o });
  // le bras monte du bas de l'écran et se referme sur la molette
  const tour = 0.04 * a, prise = arc(...M, R + 4, R + 4, 0.64 + tour, 0.31 + tour);
  const B = [...souple([[60, 66], [57, 56], [62, 46], [58, 35], [61, 25], [68, 20 + (y - 17)], prise[0]]), ...prise.slice(1)]; T.trait(T.hd ? adoucir(B, 1.8) : B, 15);
  T.rond(...M, R, 15); T.trait([sur(...M, 3, a * 0.21), sur(...M, R - 2, a * 0.21)], 15);
  for (let i = -2; i <= 2; i++) T.pt(...sur(...M, R + 5, i * 0.1), Math.abs(a * 0.21 - i * 0.1) < 0.05 ? 15 : 6);
  fin(T, 71, 38, 'LEARN', 4, 15); petit(T, 71, 58, cible, 8);
}
