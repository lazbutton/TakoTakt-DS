// SANS LE MAC : un téléphone à ficelle. Personne au bout, le fil pend ; le Mac est là sans l'app, il se tend à demi ; l'app
// répond, il vibre, et l'écran d'avant revient. Gravé dans la carte.
import { arc, borne, mel } from './toile.js';
import { finAuCentre } from './lettres.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SANS LE MAC', figure: 'un téléphone à ficelle',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'lien', quoi: '0 : aucun Mac ; 1 : un Mac, l’app fermée ; 2 : l’app répond', quand: 'elle le sait seule : la prise USB, puis un bonjour de l’app toutes les deux secondes' }],
  repos: { v: [0, 0, 0, 0], lien: 0, t: 0.4 }, tourne: { lien: 1, t: 0.4 }, boucle: 32,
};
/** Un pot : son ouverture vers le dehors, son fond vers le fil. `s` : 1 à gauche, −1 à droite. */
function pot(T, x, y, s, n) {
  T.trait([[x, y - 8], [x + s * 15, y - 6]], n); T.trait([[x, y + 8], [x + s * 15, y + 6]], n);
  T.trait(arc(x, y, 3, 8), n); T.trait(arc(x + s * 15, y, 2, 6, s > 0 ? 0 : 0.5, s > 0 ? 0.5 : 1), n);
  T.trait(arc(x + s * 5, y, 3, 7.4, s > 0 ? 0 : 0.5, s > 0 ? 0.5 : 1), 5);
}
export function dessiner(T, { lien }, t) {
  const yg = 20, yd = 20, a = 27, b = 100, tend = [1, 0.32, 0][lien], P = [], bal = Math.sin((t / secondes(32)) * 2 * Math.PI);
  pot(T, 10, yg, 1, lien ? 14 : 11); pot(T, 117, yd, -1, lien === 2 ? 14 : lien ? 9 : 6);
  const N = T.hd ? 200 : 60;
  for (let i = 0; i <= N; i++) {
    const u = i / N, creux = 4 * u * (1 - u), onde = lien === 2 ? Math.sin(u * Math.PI * 6) * Math.sin(t * 60) * 2.4 * Math.sin(u * Math.PI) : 0;
    P.push([mel(a, b, u) + (lien === 0 ? creux * bal * 2.5 : 0), 20 + creux * tend * 21 + onde]);
  }
  T.trait(P, lien ? 13 : 10);
  if (lien < 2) finAuCentre(T, 64, 50, lien ? 'OPEN ATELIER' : 'NO MAC', lien ? 2 : 3, 15);
}
