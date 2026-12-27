// UNE SECONDE OU DEUX, quand quelque chose n'a pas marché : elle hausse les épaules, tous les bras ouverts d'un bord à
// l'autre de l'écran. Ce n'est pas grave ; ce qui a manqué est écrit en petit.
import { borne, lisse, mel, TOUR } from './toile.js';
import { finAuCentre, petitAuCentre } from './lettres.js';
import { regard, souple, tete } from './poulpe.js';
import { pas, secondes } from './musique.js';
import { fluide } from './chat.js';

const RIEN = { nom: '' }, BOUCLE = 16;
export const FICHE = {
  titre: 'MOMENT · OOPS', figure: 'la pieuvre hausse les épaules', molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'quoi', quoi: 'ce qui n’a pas marché, en deux ou trois mots', quand: 'à chaque erreur' }, { cle: 'depuis', quoi: 'l’instant où c’est arrivé, en secondes', quand: 'avec lui' }],
  repos: { v: [0, 0, 0, 0], quoi: 'DISK FULL', t: secondes(3) }, tourne: { quoi: 'NOTHING TO UNDO', t: secondes(7) }, boucle: BOUCLE,
};
export function dessiner(T, { quoi, depuis = 0 }, t) {
  const p = ((pas(t - depuis) % BOUCLE) + BOUCLE) % BOUCLE, leve = lisse(p / 1) * (1 - lisse((p - 5) / 1.5)) + 0.75 * lisse((p - 8) / 0.8) * (1 - lisse((p - 11) / 2));
  const C = { x: 64, y: 62 + 1.5 * leve, r: 13, rot: 0.03 * leve * (p < 7 ? 1 : -1), ey: 0.94 };
  // trois bras de chaque côté : l'épaule monte, l'avant-bras s'ouvre, la main se renverse vers le ciel
  for (const c of [-1, 1]) [[14, 27, 15], [26, 41, 11], [39, 55, 7]].forEach(([de, l, n], i) => {
    const h = mel(0, -19 + i * 5, leve), x = (u) => C.x + c * u;
    T.trait((T.hd ? fluide : souple)([[x(de - 4), 66], [x(de), 61.5 - 2 * leve], [x(mel(de, l, 0.55)), 62 + h * 0.3], [x(l - 1), 62 + h * 0.8], [x(l + 4), 61.5 + h], [x(l + 8), 61.5 + h - 1.5 * leve]]), n);
  });
  T.cacher(tete(C)); T.trait(tete(C), 15); regard(T, C, p > 6.6 && p < 7.2 ? 'clos' : 'ouverts', { du: p < 7 ? 2.4 : -2.4, dv: 1.5 * leve });
  finAuCentre(T, 64, 1, 'OOPS', 3, 15); petitAuCentre(T, 64, 18, quoi, 8);
}
