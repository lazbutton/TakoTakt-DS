// UN MOMENT, tant que ça charge : elle jongle avec trois balles, et les suit des yeux. À gauche, ce qui arrive.
import { arc, lisse, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { corps, onde, souple, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 98;
export const FICHE = {
  titre: 'MOMENT · LOADING', figure: 'la pieuvre jongle en attendant',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'morceau', quoi: 'le nom de ce qui se charge', quand: 'au début' }],
  repos: { v: [0, 0, 0, 0], morceau: 'NIGHT BUS', t: 0.404 }, tourne: { morceau: 'SODIUM LIGHT', t: secondes(6.2) }, boucle: 16,
};
const mod = (a) => ((a % 1) + 1) % 1;
/** Une main, à son moment `h` : elle reçoit dehors, ramène la balle en creux, la lance dedans, et repart. */
const main = (c, h) => (h < 0.45 ? [X + c * mel(24, 17, h / 0.45), 38 + 4 * Math.sin((h / 0.45) * Math.PI)] : [X + c * mel(17, 24, lisse((h - 0.45) / 0.55)), 38 - 1.5 * Math.sin(((h - 0.45) / 0.55) * Math.PI)]);
export function dessiner(T, { morceau }, t) {
  const q = pas(t) / 8, hd = mod((q - 0.35) * 3), hg = mod((q - 0.85) * 3);
  // trois balles, chacune un tiers de tour derrière l'autre : en l'air, puis un instant dans la main
  const balles = [0, 1, 2].map((i) => { const f = mod(q + i / 3), c = f < 0.5 ? 1 : -1, s = (f % 0.5) * 2; if (s >= 0.7) { const m = main(c, ((s - 0.7) / 0.3) * 0.45); return [m[0], m[1] - 3]; } const u = s / 0.7; return [X + c * mel(-17, 24, u), 35 - 4 * 30 * u * (1 - u)]; });
  const haute = balles.reduce((a, b) => (b[1] < a[1] ? b : a)), C = { x: X, y: 49, r: 9, rot: 0.012 * Math.sin(q * 2 * Math.PI) };
  const bras = (c, m) => [...onde([[X + c * 2.45, C.y], [X + c * 5, 60], [X + c * 8, 53]]), ...souple([[X + c * 8, 53], [X + c * 12, 56], [X + c * 19, 50], [m[0] + c * 1, m[1] + 4], [m[0], m[1]]]).slice(1)];
  T.trait(corps(C, bras(-1, main(-1, hg)), bras(1, main(1, hd))), 15);
  yeux(T, C, { ecart: 4.4, du: (haute[0] - X) * 0.18, dv: 2 });
  for (const [x, y] of balles) { const O = arc(x, y, 2.4); T.cacher(O); T.trait(O, 15); }
  fin(T, 3, 26, 'LOADING', 3, 15); petit(T, 3, 45, morceau, 8);
}
