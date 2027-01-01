// PASSAGE : elle traverse l'écran d'une seule poussée. Devant elle, la page d'avant ; dans son sillage, celle d'après.
import { arc, borne, H, lisse, mel } from './toile.js';
import { nageuse } from './poulpe.js';
import { coller, DUREE, tour } from './passages.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'PASSAGE · SWIM', figure: 'la pieuvre traverse à la nage',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'avant', quoi: 'l’image de la page qu’on quitte', quand: 'une fois, au départ' }, { cle: 'apres', quoi: 'l’image de la page qui vient', quand: 'à chaque image' },
    { cle: 'k', quoi: 'où en est le passage, de 0 à 1 ; sept images', quand: 'à chaque image' },
  ],
  repos: { v: [0, 0, 0, 0], t: 0.5 + (3 / 7) * DUREE }, tourne: { t: 1.7 + (4 / 7) * DUREE }, boucle: 33.6,
};

export function dessiner(T, etat, t) {
  const o = etat.apres ? etat : tour(t), { avant, apres } = o, k = etat.k ?? o.k;
  if (k <= 0) return coller(T, avant); if (k >= 1) return coller(T, apres);
  const pale = 1 - 0.66 * Math.min(1, k * 5); // la page qu’on quitte s’efface : le geste est seul à être blanc
  // elle nage dans une bande de noir : la page d'avant s'ouvre devant sa tête, celle d'après se referme derrière ses bras
  const x = mel(6, 186, k ** 0.92), y = 33, devant = (Y) => x + 13 - 0.012 * (Y - y) ** 2, apresElle = (Y) => x - 58 + 0.012 * (Y - y) ** 2;
  coller(T, avant, (X, Y) => pale * borne(X - devant(Y) + 0.5)); coller(T, apres, (X, Y) => borne(apresElle(Y) - X + 0.5));
  if (T.hd) for (const [d, n] of [[devant, 15], [apresElle, 6]]) { const V = Array.from({ length: 133 }, (_, i) => [d(i / 2 - 1), i / 2 - 1]); T.ourler(V, 1.1); T.trait(V, n); }
  else { T.trait(Array.from({ length: H }, (_, Y) => [devant(Y), Y]), 15); T.trait(Array.from({ length: H }, (_, Y) => [apresElle(Y), Y]), 6); }
  for (const [dx, dy, r] of [[-34, -17, 2], [-26, T.hd ? 16 : 19, 1], [-41, T.hd ? 20 : 12, 2], [-20, -20, 1]]) T.trait(arc(x + dx, y + dy, r), 8);
  nageuse(T, { x: x - 17, y, r: 13, rot: 0.25 }, { elan: 1 - lisse(k * 1.5), phase: k * 1.5, long: 26, cache: true });
}
