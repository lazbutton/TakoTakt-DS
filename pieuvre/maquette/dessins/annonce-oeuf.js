// UNE SECONDE OU DEUX, quand on ouvre un morceau neuf : un œuf remue, se fend, et la voilà, la coquille sur la tête.
import { arc, borne, grille, lisse, mel, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { place, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 24, X = 31, SOL = 60;
export const FICHE = {
  titre: 'MOMENT · NEW SONG', figure: 'la pieuvre sort d’un œuf', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'nom', quoi: 'le nom du morceau neuf', quand: 'quand on l’ouvre' }, { cle: 'depuis', quoi: 'l’instant où on l’a ouvert, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], nom: 'UNTITLED', t: secondes(13) }, tourne: { t: secondes(5.2) }, boucle: BOUCLE,
};
const RX = 18, RY = 25, CY = SOL - 25, FENTE = SOL - 19; // l'œuf, et la hauteur où il se fend
/** Le bord de l'œuf : plus pointu en haut. */
const oeuf = (de, a) => Array.from({ length: 49 }, (_, i) => { const q = mel(de, a, i / 48) * TOUR; return [Math.sin(q), -Math.cos(q)]; }).map(([u, v]) => [X + u * RX * (1 - (v < 0 ? 0.16 * v * v : 0)), CY + v * RY]);
const DENTS = [[-17.6, 0], [-13, -4], [-9, 2], [-4, -4], [1, 2], [6, -4], [11, 2], [17.6, -1]];
export function dessiner(T, { nom, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, fendu = borne((p - 2.5) / 2), sort = lisse((p - 5) / 1.6), rebond = Math.sin(borne((p - 6.6) / 3) * TOUR) * (1 - borne((p - 6.6) / 3)) * 2;
  const secoue = p < 5 ? Math.sin(p * 4.2) * 0.012 * borne(p / 2) * (1 + p / 3) : 0, tourne = (P) => P.map(([x, y]) => [X + (x - X) * Math.cos(secoue * TOUR) - (y - SOL) * Math.sin(secoue * TOUR), SOL + (x - X) * Math.sin(secoue * TOUR) + (y - SOL) * Math.cos(secoue * TOUR)]);
  T.trait([[X - 26, SOL + 1], [X + 26, SOL + 1]], 5);
  const bas = [...DENTS.map(([u, v]) => [X + u, FENTE + v]), ...oeuf(0.25 + 0.04, 0.75 - 0.04)];
  if (!sort) {
    T.trait(tourne(oeuf(0, 1)), 15);
    if (fendu) T.trait(tourne(DENTS.slice(0, 1 + Math.ceil(fendu * 7)).map(([u, v]) => [X + u, FENTE + v])), 13);
    return ecrire(T, nom);
  }
  // elle : la tête sort de la coquille, qui lui reste sur le crâne
  const b = 0.012 * Math.sin((p / 8) * TOUR) * sort, C = { x: X, y: grille(mel(SOL + 2, SOL - 17, sort) - rebond), r: 11, rot: b, ey: 1 + rebond * 0.02 };
  T.fenetre(0, 0, 127, SOL - 2); T.trait(tete(C), 15); T.fenetre(); regard(T, C, p > 15.4 && p < 16 ? 'clos' : 'ouverts', { du: p > 9 ? 1.4 : 0 });
  const H = [[-9.6, 20], [-6, 23], [-2, 19.6], [2.5, 23], [6, 19.6], [9.6, 21]].map(([u, v]) => place(C, u, v)), dome = arc(0, 0, 9.6, 11.5, -0.25, 0.25).map(([u, v]) => place(C, u, 20.5 - v));
  T.cacher([...H, ...dome.slice().reverse()]); T.trait(H, 13); T.trait(dome, 13);
  // la coquille du bas passe devant elle ; deux bras se posent sur son bord
  T.cacher(bas); T.trait([...bas, bas[0]], 13);
  if (sort > 0.7) for (const c of [-1, 1]) { const x = X + c * 13, B = souple(T.hd ? [[x - c * 3.4, FENTE - 2.4], [x + c * 0.6, FENTE - 7], [x + c * 5, FENTE - 4.5], [x + c * 6, FENTE + 0.5], [x + c * 5, FENTE + 5]] : [[x - c * 4, FENTE - 3], [x - c * 1, FENTE - 7], [x + c * 3, FENTE - 4], [x + c * 3.6, FENTE + 4 + (c > 0 ? 0 : 1)]]); T.trait(B, 15); }
  // des éclats de coquille, au moment où elle sort
  const e = (p - 5) / 3; if (e < 1) for (const [a, d] of [[-0.18, 1], [-0.11, 0.8], [0.12, 0.9], [0.19, 1.1]]) { const x = X + Math.sin(a * TOUR) * (16 + 16 * e * d), y = FENTE - 6 - Math.cos(a * TOUR) * 24 * e * d + 26 * e * e; T.trait([[x, y], [x + 2, y - 1]], 12 * (1 - e)); }
  ecrire(T, nom);
}
function ecrire(T, nom) { fin(T, 68, 8, 'NEW', 4, 15); fin(T, 68, 30, 'SONG', 4, 15); petit(T, 69, 53, nom, 8); }
