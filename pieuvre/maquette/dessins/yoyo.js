// UNE SECONDE, quand on annule ou qu'on refait : un yo-yo qui remonte dans la main, ou qui repart. À droite, ce que ça défait.
import { bezier, borne, grille, lisse, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'ANNULER, REFAIRE', figure: 'un yo-yo',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'sens', quoi: '−1 : défait ; 1 : refait', quand: 'à chaque annulation' }, { cle: 'quoi', quoi: 'ce qui change, en deux mots', quand: 'avec elle' }],
  repos: { v: [0, 0, 0, 0], sens: -1, quoi: 'CUTOFF', t: 0.34 }, tourne: { sens: 1, quoi: 'STEP 5', t: 0.5 }, boucle: 16,
};
export function dessiner(T, { sens, quoi }, t) {
  const u = (t % secondes(16)) / 0.9, k = lisse(borne(u)), x = 28, y = grille(sens < 0 ? mel(50, 15, k) : mel(15, 50, k)), v = Math.sin(borne(u) * Math.PI);
  // de profil : deux moitiés rondes, et le fil qui s'enroule entre elles
  T.trait([[x, 0], [x, y]], 9);
  for (const s of [-1, 1]) { const D = [[x + s * 2, y - 10], ...bezier([x + s * 2, y - 10], [x + s * 9, y - 10], [x + s * 11, y - 5], [x + s * 11, y]), ...bezier([x + s * 11, y], [x + s * 11, y + 5], [x + s * 9, y + 10], [x + s * 2, y + 10]), [x + s * 2, y - 10]]; T.cacher(D); T.trait(D, 15); T.trait(bezier([x + s * 5, y - 7], [x + s * 8, y - 5], [x + s * 8, y + 5], [x + s * 5, y + 7]), 6); }
  if (T.hd) T.trait([[x - 2, y], [x + 2, y]], 9); // l'axe, où le fil s'enroule
  // derrière lui, d'où il vient
  if (v > 0.25) for (const [d, l] of [[-7, 5], [0, 9], [7, 5]]) { const s = sens < 0 ? 1 : -1, y0 = y + s * (13 - Math.abs(d) / 3), y1 = y0 + s * l * v; if (d || sens < 0) T.trait([[x + d, grille(y0)], [x + d, grille(y1)]], 6); }
  fin(T, 56, 16, sens < 0 ? 'UNDO' : 'REDO', 4, 15); petit(T, 57, 41, quoi, 8);
}
