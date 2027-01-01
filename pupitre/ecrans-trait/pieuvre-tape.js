// UN MOMENT, quand on tape le tempo : la pieuvre du logo bat la mesure du bout d'un bras. À droite, le tempo en très grand.
import { lisse, mel } from './toile.js';
import { finADroite, petit } from './lettres.js';
import { corps, onde, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 57;
export const FICHE = {
  titre: 'MOMENT · TAP', figure: 'la pieuvre bat la mesure',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'bpm', quoi: 'le tempo qu’on tape', quand: 'à chaque coup' }, { cle: 't', quoi: 'l’âge du dernier coup', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], bpm: 140, t: secondes(0.25) }, tourne: { bpm: 128, t: secondes(2.6) }, boucle: 16,
};
export function dessiner(T, { bpm }, t) {
  const p = pas(t) % 4, rang = Math.floor(pas(t) / 4) % 4;
  // le bras se lève pendant le temps, tombe d'un coup sur le suivant ; elle rebondit avec lui
  const leve = p < 3.1 ? lisse((p - 0.5) / 1.9) : 1 - ((p - 3.1) / 0.9) ** 2, choc = Math.exp(-p * 1.5);
  const x = 20, C = { x, y: 41 + 2 * choc, r: 11, rot: mel(0.03, -0.025, leve), ey: 1 - 0.06 * choc, ex: 1 + 0.05 * choc }, y = C.y;
  const g = onde([[x - 3, y], [x - 6, SOL], [x - 10, 46], [x - 14, SOL], [x - 18, 51]]);
  const m = (a, b) => [mel(a[0], b[0], leve) + 5 * Math.sin(Math.PI * leve) * (a[0] > x + 28), mel(a[1], b[1], leve)];
  const d = [...onde([[x + 3, y], [x + 6, SOL], [x + 10, 46]]), ...souple([[x + 10, 46], [x + 14, 52], m([x + 20, 44], [x + 22, 47]), m([x + 26, 35], [x + 27, 37]), m([x + 32, 42], [x + 27, 28]), m([53, SOL], [42, 21])]).slice(1)];
  T.trait(corps(C, g, d), 15);
  yeux(T, C, { du: mel(1.5, 0.5, leve), dv: mel(-1, 1, leve) });
  if (p < 1.4) for (const c of [-1, 1]) for (const [a, b, u, v] of [[5, 0, 8, 0], [4, -4, 7, -7]]) T.trait([[53 + c * (a + p), SOL + b - p * !!b], [53 + c * (u + p), SOL + v - p * !!b]], 15 * (1 - p / 1.5));
  finADroite(T, 125, 12, bpm, 8, 15);
  petit(T, 113, 53, 'TAP', 8);
  for (let i = 0; i < 4; i++) T.pt(79 + i * 6, 55, i === rang ? 15 : 5);
}
