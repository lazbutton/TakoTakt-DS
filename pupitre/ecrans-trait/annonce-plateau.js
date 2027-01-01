// UNE ANNONCE, quand on veut une neuvième piste : la pieuvre a déjà un plateau au bout de chacun de ses huit bras.
import { arc, bezier, cadre, grille, mel, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { bras, corps, regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 94;
export const FICHE = {
  titre: 'MOMENT · 8 OF 8', figure: 'la pieuvre et ses huit plateaux',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qui est plein (TRACKS, SCENES, SLOTS)', quand: 'au début' }, { cle: 't', quoi: 'l’âge de l’annonce', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], quoi: 'TRACKS', t: secondes(2) }, tourne: { quoi: 'SCENES', t: secondes(9.5) }, boucle: 16,
};
const MAINS = [[-29, -1], [-28, -15], [-20, -27], [-7, -35], [7, -35], [20, -27], [28, -15], [29, -1]];
/** Ce qu'elle porte : un verre, une tasse, une bouteille, une cloche… */
const SERVIS = [(x, y) => [[[x - 2, y - 5], [x - 1, y], [x + 1, y], [x + 2, y - 5]]], (x, y) => [arc(x, y, 3, 3, 0.75, 1.25)], (x, y) => [[[x - 2, y], [x - 2, y - 4], [x, y - 6], [x, y - 7]], [[x + 2, y], [x + 2, y - 4], [x, y - 6]]], (x, y) => [cadre(x - 2, y - 4, 5, 5)]];
/** Les mêmes sur la toile fine : le verre et ce qu'il contient, la cloche et son bouton, la bouteille et son goulot, la tasse et son anse. */
const FINS = [(x, y) => [[[x - 2, y - 5], [x - 1.2, y], [x + 1.2, y], [x + 2, y - 5]], [[x - 1.7, y - 3], [x + 1.7, y - 3]]], (x, y) => [arc(x, y, 3.2, 3.2, 0.75, 1.25), [[x, y - 4], [x + 0.01, y - 4]]], (x, y) => [[[x - 0.7, y - 8], [x - 0.7, y - 6], ...bezier([x - 0.7, y - 6], [x - 0.7, y - 4.6], [x - 2, y - 5], [x - 2, y - 3.4], 10), [x - 2, y], [x + 2, y], [x + 2, y - 3.4], ...bezier([x + 2, y - 3.4], [x + 2, y - 5], [x + 0.7, y - 4.6], [x + 0.7, y - 6], 10), [x + 0.7, y - 8], [x - 0.7, y - 8]]], (x, y) => [[[x - 2.4, y - 4], ...bezier([x - 2.4, y - 4], [x - 2.4, y - 0.6], [x - 1.4, y], [x, y], 8), ...bezier([x, y], [x + 1.4, y], [x + 2.4, y - 0.6], [x + 2.4, y - 4], 8), [x - 2.4, y - 4]], arc(x + 2.6, y - 2.6, 1.2, 1.1, 0, 0.5)]];

export function dessiner(T, { quoi }, t) {
  const k = pas(t) / 16, h = Math.sin(k * TOUR * 2), C = { x: X + h * 1.5, y: 48, r: 8.5, rot: 0.012 * h };
  const M = MAINS.map(([a, b], i) => [X + a, C.y + b + grille(1.3 * Math.sin((k * 2 + i * 0.13) * TOUR))]);
  // les bras du haut sortent de derrière la tête ; ceux du bas partent du cou, et finissent ses jambes
  M.forEach(([x, y], i) => { const c = i < 4 ? -1 : 1, q = i < 4 ? i : 7 - i, P = (u, v) => [C.x + c * u, C.y + v]; if (q) T.trait(souple([[P(3, -1), P(3, -8), P(2, -14)][q - 1], [P(12, -3), P(10, -13), P(5, -22)][q - 1], [mel(P(12, 0)[0], x, 0.65), mel(C.y - q * 6, y, 0.55)], [x, y]], T.hd ? 20 : 8), 15); });
  if (T.hd) T.cacher(tete(C)); T.trait(corps(C, bras(C, -1, { sol: 62, main: M[0], coude: 3 }), bras(C, 1, { sol: 62, main: M[7], coude: 3 })), 15); if (!T.hd) { T.cacher(tete(C)); T.trait(tete(C), 15); } regard(T, C, 'ouverts', { du: 3 * Math.sin(k * TOUR), dv: 1.5 });
  M.forEach(([x, y], i) => { x = grille(x); if (T.hd) { T.trait([[x - 5, y - 0.2], [x + 5, y - 0.2]], 12); for (const s of FINS[(i * 3) % 4](x, y - 1)) T.trait(s, 9); return; } T.trait([[x - 5, y - 1], [x + 5, y - 1]], 12); for (const s of SERVIS[(i * 3) % 4](x, y - 2)) T.trait(s, 8); });
  fin(T, 2, 20, '8', 5, 15); petit(T, 17, 28, 'OF', 8); fin(T, 30, 20, '8', 5, 15); petit(T, 3, 47, quoi, 8);
}
