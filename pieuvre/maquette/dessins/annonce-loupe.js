// QUAND UN SON OU UN PLUGIN NE SE TROUVE PLUS : elle le cherche à la loupe, à gauche, à droite, puis nous regarde au travers :
// un œil énorme.
import { borne, grille, lisse, mel, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { corps, onde, place, souple } from './poulpe.js';
import { pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' }, BOUCLE = 32;
export const FICHE = {
  titre: 'MOMENT · MISSING', figure: 'la pieuvre cherche à la loupe', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'nom', quoi: 'le nom du sample ou du plugin introuvable', quand: 'à l’ouverture du morceau' }],
  repos: { v: [0, 0, 0, 0], nom: 'VOX LOOP 2', t: secondes(14) }, tourne: { nom: 'DECAPITATOR', t: secondes(4) }, boucle: BOUCLE,
};
export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % BOUCLE) + BOUCLE) % BOUCLE, C = { x: 96, y: 53, r: 14 };
  // la loupe : elle fouille en bas à droite, puis à gauche, et s'arrête devant son œil
  const etapes = [[0, 117, 50], [3, 117, 50], [5, 76, 50], [8, 76, 50], [10.5, 88, 34], [26, 88, 34], [29, 117, 50], [32, 117, 50]]; let i = 0; while (p > etapes[i + 1][0]) i++;
  const k = lisse((p - etapes[i][0]) / (etapes[i + 1][0] - etapes[i][0])), lx = mel(etapes[i][1], etapes[i + 1][1], k), ly = mel(etapes[i][2], etapes[i + 1][2], k), voit = p > 10 && p < 26.5, R = voit ? 10 : 8;
  C.rot = 0.02 * borne((lx - 96) / 20, -1, 1); C.x += (lx - 96) * 0.08;
  T.trait(corps(C, onde([[C.x - 3.8, C.y], [C.x - 8, 66], [C.x - 14, 60], [C.x - 19, 66]]), onde([[C.x + 3.8, C.y], [C.x + 8, 66], [C.x + 14, 60], [C.x + 19, 66]])), 15);
  const carre = (x, y, l, n = 15) => { if (T.hd) { T.carre(x, y, l, n); return; } const a = grille(x - (l - 1) / 2), b = grille(y - (l - 1) / 2); for (let u = 0; u < l; u++) for (let v = 0; v < l; v++) T.pt(a + u, b + v, n); };
  const cligne = p > 20 && p < 20.7, du = borne((lx - 96) / 21, -1, 1) * (voit ? 0 : 3), dv = voit ? 0 : -3.5;
  for (const s of [-1, 1]) { const [x, y] = place(C, s * 4.4 + du * 0.8 + (voit && s > 0 ? 1.6 : 0), 14.5 + dv); if (cligne) T.trait([[x - 1.5, y + 1], [x + 1.5, y + 1]], 15); else carre(x, y, 3); }
  // le verre passe devant ; au travers, l'œil est immense
  const O = Array.from({ length: 41 }, (_, j) => [lx + Math.sin((j / 40) * TOUR) * R, ly + Math.cos((j / 40) * TOUR) * R]); T.cacher(O); T.trait(O, 15);
  if (voit) { if (cligne) T.trait([[lx - 5, ly + 1], [lx + 5, ly + 1]], 15); else carre(lx, ly, 7); T.trait([[lx - 7, ly - 2], [lx - 5.5, ly - 5]], 8); }
  else { T.trait([[lx - 4.5, ly - 1], [lx - 3, ly - 4]], 8); }
  // le manche, et le bras qui le tient
  const c = lx < 100 ? -1 : 1, m = [lx + c * R * 0.72, ly + R * 0.72], b = [m[0] + c * 6, m[1] + 6]; T.trait([m, b], 11, { e: T.hd ? 2.4 : 1.8 });
  T.trait((T.hd ? fluide : souple)([[C.x + c * 14, 66], [C.x + c * 20, 60], [b[0] + c * 3, b[1] + 3], b]), 15);
  fin(T, 3, 14, 'MISSING', 3, 15); petit(T, 4, 33, nom, 8);
}
