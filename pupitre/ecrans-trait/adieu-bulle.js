// QUAND ON ÉTEINT : une bulle se gonfle autour d'elle, l'emporte ; elle fait signe, et s'en va par le haut. Il reste trois
// petites bulles, puis plus rien. Gravé dans la carte ; la dernière image est noire.
import { arc, borne, lisse, mel } from './toile.js';
import { onde, regard, souple, corps } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'À L’EXTINCTION · BUBBLE', figure: 'elle s’en va dans une bulle',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(7.4) }, tourne: { t: secondes(11) }, boucle: 24,
};
export function dessiner(T, _, t) {
  const p = pas(t) % 24, gonfle = lisse((p - 0.6) / 2.6), monte = borne((p - 3) / 13), h = monte ** 1.7, vague = Math.sin((p - 3) * 0.55) * lisse((p - 3) / 3);
  const cx = 64 + 13 * vague, cy = 34 - 71 * h, R = 23 * gonfle, mou = Math.exp(-Math.max(0, p - 3.2) * 0.5) * Math.sin(p * 2.4) * 0.09 * gonfle;
  // elle, ramassée au creux ; un bras salue
  const C = { x: cx, y: mel(44, cy + 9, lisse((p - 2) / 1.6)), r: 8.6, rot: 0.02 * vague }, s = Math.sin(p * 2.1), salut = lisse((p - 3.6) / 1.2);
  const g = onde([[C.x - 2.35, C.y], [C.x - 4.8, C.y + 11], [C.x - 8, C.y + 4], [C.x - 11, C.y + 9], [C.x - 14.5, C.y + 4]]);
  const d = [...onde([[C.x + 2.35, C.y], [C.x + 4.8, C.y + 11], [C.x + 8, C.y + 4]]), ...souple([[C.x + 8, C.y + 4], [C.x + 11, C.y + 6], [C.x + 14, C.y + mel(5, -1, salut)], [C.x + 15 + 0.6 * s * salut, C.y + mel(3, -7, salut)], [C.x + 14.8 + 2.6 * s * salut, C.y + mel(1, -13, salut)]]).slice(1)];
  if (cy > -40) {
    if (gonfle > 0 && gonfle < 1) T.trait(arc(cx, 57 - R, R), 12);
    if (gonfle >= 1) { T.trait(arc(cx, cy, R * (1 + mou), R * (1 - mou)), 12); T.trait(arc(cx, cy, 19.5, 19.5, 0.79, 0.9), 7); T.trait(arc(cx, cy, 19.5, 19.5, 0.93, 0.95), 7); }
    T.trait(corps(C, g, d), 15); regard(T, C, p > 9 && p < 9.7 ? 'clos' : 'ouverts', { dv: gonfle < 1 ? 1.5 : 0, du: gonfle < 1 ? 1.5 * Math.sin(p * 2) : 0 });
  }
  // trois petites la suivent
  for (const [a, x, r, v] of [[6, 49, 2.6, 5.2], [8, 78, 1.8, 5.6], [10.5, 60, 1.4, 6]]) { const y = 66 - (p - a) * v; if (p > a && y > -4) T.rond(x + 2 * Math.sin((p - a) * 1.2), y, r, 9); }
}
