// UNE SECONDE, quand on copie : elle se dédouble. Une seconde pieuvre glisse hors de la première ; elles se découvrent.
import { borne, lisse, mel } from './toile.js';
import { finAuCentre, petitAuCentre } from './lettres.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 16;
export const FICHE = {
  titre: 'MOMENT · COPY', figure: 'la pieuvre se dédouble', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qu’on a copié : la mesure, la scène, la piste', quand: 'quand on copie' }, { cle: 'depuis', quoi: 'l’instant où on l’a fait, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], quoi: 'BAR 2', t: secondes(7) }, tourne: { quoi: 'DROP', t: secondes(1.7) }, boucle: BOUCLE,
};
export function dessiner(T, { quoi, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, k = lisse((p - 0.3) / 3.4), e = mel(0, 25, k) + 3 * Math.sin(borne((p - 3.7) / 2) * Math.PI), tire = Math.sin(borne((p - 0.3) / 3.4) * Math.PI);
  const voit = lisse((p - 4.5) / 1), salue = lisse((p - 6) / 0.8) * (1 - lisse((p - 12) / 1));
  // la main du dedans monte, et tape dans celle de l'autre, sur le temps : le même geste, en miroir
  const x = p - 6, tape = x < 0 ? 0 : x < 4 ? 1 - 0.55 * Math.abs(Math.sin((x / 2) * Math.PI)) : 1, leve = salue;
  for (const c of [-1, 1]) {
    const C = { x: 64 + c * e, y: 26, r: 9.4, rot: 0.03 * c * tire + 0.012 * c * leve * (1 - tape), ex: 1 + 0.12 * tire }, main = leve > 0.05 ? [mel(C.x - c * 14, 64 + c * mel(6, 0.5, tape), leve), mel(37, 9, leve)] : undefined;
    const dedans = { sol: 39, main, coude: 3 }, dehors = { sol: 39 };
    pieuvre(T, C, { g: c < 0 ? dehors : dedans, d: c < 0 ? dedans : dehors, n: c < 0 ? 15 : mel(6, 15, k), du: -c * 2.6 * voit, dv: leve, cache: true });
  }
  const eclat = leve > 0.9 && x < 6 ? 1 - ((x + 0.02) % 2) / 1.1 : 0; if (eclat > 0) for (const [a, b] of [[0, -1], [-0.8, -0.7], [0.8, -0.7]]) T.trait([[64 + a * 4, 7 + b * 3], [64 + a * 8, 7 + b * 6]], 15 * eclat);
  finAuCentre(T, 64, 42, 'COPY', 3, 15); petitAuCentre(T, 64, 58, quoi, 8);
}
