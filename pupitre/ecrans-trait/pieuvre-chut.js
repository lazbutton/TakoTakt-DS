// UN MOMENT, quand on coupe une piste : tout retombe. Ses bras s'étalent par terre d'un bord à l'autre, sa tête s'affaisse,
// un œil se ferme ; l'autre veille. En haut, ce qu'on vient de couper.
import { borne, mel } from './toile.js';
import { fin, petit } from './lettres.js';
import { adoucir, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, X = 95, SOL = 58;
export const FICHE = {
  titre: 'MOMENT · MUTE', figure: 'la pieuvre s’étale, un œil fermé',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'piste', quoi: 'le nom de ce qui est coupé', quand: 'quand on coupe' }],
  repos: { v: [0, 0, 0, 0], piste: 'BASS', t: secondes(8) }, tourne: { piste: 'MELODY', t: secondes(1.7) }, boucle: 16,
};
export function dessiner(T, { piste }, t) {
  const p = pas(t) % 16, k = 1 - Math.exp(-Math.max(0, p - 1) * 0.9) * Math.cos(Math.max(0, p - 1) * 1.6), a = Math.exp(-Math.max(0, p - 1) * 0.75) * borne(6 - p), souffle = p > 5 ? Math.sin(((p - 5) / 11) * 4 * Math.PI) * 0.8 : 0;
  // d'une pieuvre debout à une flaque : la tête s'affaisse jusqu'au sol, deux plis restent de chaque côté
  const C = { x: X, y: 45, r: 12 }, N = 26, D = tete(C).map(([x, y], i) => { const g = i < N ? i : 50 - i, u = mel(-1.95, 0, g / (N - 1)), s = i < N ? 1 : -1; return [mel(x, X + s * Math.sin(u) * 17, k), mel(y, Math.min(SOL, SOL - 6 - Math.cos(u) * (12 + souffle)), k)]; });
  const bras = (s, fin) => { const P = [], de = mel(4, 17, k); for (let d = de; d <= fin; d += 1) { const e = d - de, pli = e < 20 ? 11 * Math.exp(-e / 9) * k : 0; P.push([X + s * d, SOL - 5 * a - pli * (1 - Math.cos((e / 10) * 2 * Math.PI)) / 2 + Math.sin((e / 10 - p * 0.25) * 2 * Math.PI) * 6 * a * borne(e / 6)]); } return P; };
  const P = [...bras(-1, X + 1).reverse(), ...D, ...bras(1, 128 - X)]; T.trait(T.hd ? adoucir(P, 0.7) : P, 15);
  yeux(T, { ...C, y: mel(45, SOL + 3, k) }, { og: p < 2.2 ? 1 : 0, od: 1, ecart: mel(4.5, 6, k), du: -mel(0, 1, k) });
  fin(T, 4, 8, 'MUTE', 5, 15); petit(T, 4, 36, piste, 8);
}
