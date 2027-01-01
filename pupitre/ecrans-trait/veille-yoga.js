// LE REPOS, le yoga : quatre postures, chacune plus impossible que l'autre, une respiration par mesure. Elle flotte en
// lotus, tient sur un seul bras, se met sur la tête, fait un cœur. À l'envers, elle ouvre un œil pour voir si on la regarde.
import { grille, lisse, mel, TOUR } from './toile.js';
import { corps, place, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre fait son yoga',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'ou', quoi: 'où elle se met, de −1 à 1 : autre part à chaque fois', quand: 'quand la veille commence' }],
  repos: { v: [0, 0, 0, 0], ou: -0.35, t: secondes(50) }, tourne: { ou: 0.5, t: secondes(84) }, boucle: 128,
};
const SOL = 58;
/** Une posture : le cou, la tête (rot), les cinq points de chaque bras ; le souffle `s` (−1 à 1) la fait vivre. */
const POSTURES = [
  (s) => ({ y: 45 - 2 - s * 2, rot: 0, g: [[-5, 49], [-15, 48], [-13, 53.5], [-3, 53], [7, 51]].map(([x, y]) => [x, y - 2 - s * 2]), d: [[5, 49], [15, 48], [13, 53.5], [3, 53], [-7, 51]].map(([x, y]) => [x, y - 2 - s * 2]) }),
  (s) => ({ y: 40, rot: 0.012 * s, g: [[-2.6, 44], [-1.5, 49], [-1, 54], [-1, 57], [4, SOL - 1]], d: [[4, 43], [13, 41], [16 + s, 28], [11 + s, 15], [3, 9 - s]] }),
  (s) => ({ y: 37.5, rot: 0.5, g: [[-4, 33], [-13, 29 - s], [-8, 19 - s], [-15, 10 - s * 1.5], [-10, 4 - s * 1.5]].map(([x, y]) => [-x, y]), d: [[4, 33], [13, 29 - s], [8, 19 - s], [15, 10 - s * 1.5], [10, 4 - s * 1.5]].map(([x, y]) => [-x, y]) }),
  (s) => ({ y: 48 - s * 0.5, rot: 0, g: [[-6, 56], [-15, 50], [-16, 31], [-8, 16.5 - s], [0, 23 - s]], d: [[6, 56], [15, 50], [16, 31], [8, 16.5 - s], [0, 23 - s]] }),
];

export function dessiner(T, { ou }, t) {
  const p = pas(t) % 128, X = grille(64 + ou * 46), s = -Math.cos((p / 16) * TOUR), i = Math.floor(p / 32), u = lisse((p % 32 - 25) / 7), A = POSTURES[i](s), B = POSTURES[(i + 1) % 4](s), m = (a, b) => mel(a, b, u);
  // pour marcher sur la tête, elle roule ; pour en revenir, elle roule encore
  const rb = i === 2 ? 1 : B.rot, C = { x: X, y: m(A.y, B.y) - (i === 1 || i === 2 ? Math.sin(u * Math.PI) * 6 : 0), r: 8.5, rot: m(A.rot, rb), ey: 1 + s * 0.03 };
  const cote = (k, c) => souple([place(C, c * 3, 0), ...A[k].map(([x, y], j) => [X + m(x, B[k][j][0]), m(y, B[k][j][1])])], T.hd ? 24 : 8);
  T.trait([[X - 26, SOL + 2], [X + 26, SOL + 2]], 4); if (i === 0 || (i === 3 && u > 0)) T.trait([[X - 9 + s * 2, SOL + 4], [X + 9 - s * 2, SOL + 4]], 3);
  T.trait(corps(C, cote('g', -1), cote('d', 1)), 10);
  const regarde = p > 78 && p < 86, bouge = u > 0.15 && u < 0.85; yeux(T, C, { og: bouge ? 1 : 0, od: bouge || regarde ? 1 : 0, l: 2, n: 13 });
}
