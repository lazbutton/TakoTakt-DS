// UNE SECONDE, quand on refait ce qu'on avait défait : elle rembobine, d'un tour en arrière, puis refait sa roue par-dessus
// le mot. Ses reflets restent un instant en l'air : on voit le chemin.
import { borne, lisse, mel, TOUR } from './toile.js';
import { finAuCentre, petitAuCentre } from './lettres.js';
import { corps, onde, place, regard, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 16, SOL = 61;
export const FICHE = {
  titre: 'MOMENT · REDO', figure: 'la pieuvre fait la roue', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qui est refait, en deux mots', quand: 'à chaque fois qu’on refait' }, { cle: 'depuis', quoi: 'l’instant où on l’a fait, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], quoi: 'CUTOFF', t: secondes(6.5) }, tourne: { quoi: 'STEP 5', t: secondes(9) }, boucle: BOUCLE,
};
/** Où elle en est de sa roue : 0, debout à gauche ; 1, debout à droite. Le milieu de son corps suit l'arche. */
function elle(T, k, n, oeil, du = 0, tasse = 0) {
  const x = mel(15, 112, k), y = SOL - 14 - 32 * Math.sin(k * Math.PI) ** 0.9 * 1, a = k, vol = Math.sin(k * Math.PI), c = Math.cos(a * TOUR), s = Math.sin(a * TOUR), r = 7.4, q = r / 11;
  const C = { x: x - 4 * q * -s, y: y + 4 * q * c + tasse * 2, r, rot: a, ey: 1 - tasse * 0.12, ex: 1 + tasse * 0.1 }, P = ([u, v]) => place(C, u, -v);
  const cote = (d) => onde([[3 * d, 0], [6 * d + vol * d * 2, 15], [10 * d + vol * 2 * d, 5], [14 * d + vol * d, 14 - 4 * vol], [18 * d, 8 - 6 * vol]]).map(P);
  const L = corps(C, cote(-1), cote(1)); T.cacher(tete(C)); T.trait(oeil ? L : tete(C), n); if (oeil) regard(T, C, 'ouverts', { du, n });
}
export function dessiner(T, { quoi, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, recule = p < 1.6, k = recule ? 1 - lisse(p / 1.6) : lisse((p - 2.2) / 5), vite = recule ? 1 - Math.abs(p / 0.8 - 1) : Math.sin(borne((p - 2.2) / 5) * Math.PI);
  T.trait([[0, SOL + 1], [30, SOL + 1]], 5); T.trait([[97, SOL + 1], [127, SOL + 1]], 5);
  const sens = recule ? 1 : -1; if (vite > 0.1) for (const [d, n] of [[0.3, 3], [0.2, 5], [0.1, 7]]) { const q = k + sens * d * Math.min(1, vite * 1.4); if (q >= 0 && q <= 1) elle(T, q, n, false); }
  const pose = p > 7.2 ? Math.exp(-(p - 7.2) * 1.2) * Math.cos((p - 7.2) * 2.4) : p > 1.6 && p < 2.4 ? 1 - Math.abs(p - 2) / 0.4 : 0;
  elle(T, k, 15, true, p > 9 && p < 14 ? -2.6 : 0, pose);
  finAuCentre(T, 64, 38, 'REDO', 4, 15); petitAuCentre(T, 64, 59, quoi, 8);
}
