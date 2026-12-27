// Fabriqué par adapter.mjs à partir de dessins/cactus.js : ne pas modifier à la main.
// QUAND LE MORCEAU EST VIDE : un cactus dans le désert. Rien d'autre que le vent, et une boule d'herbes qui passe.
import { arc, bezier, borne, mel, TOUR } from '../dessins/toile.js';
import { fin, petit } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';

const RIEN = { nom: '' }, BOUCLE = 64;
export const FICHE = {
  titre: 'MOMENT · NO TRACK', figure: 'un cactus dans le désert',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'v', quoi: 'rien : l’écran paraît quand le morceau n’a aucune piste', quand: 'quand la liste des pistes devient vide' }],
  repos: { v: [0, 0, 0, 0], t: secondes(29) }, tourne: { t: secondes(44) }, boucle: BOUCLE,
};
const SOL = 57, X = 103;
export function dessiner(T, { mots }, t) {
  const p = ((pas(t) % BOUCLE) + BOUCLE) % BOUCLE;
  // au loin, une butte ; puis le sol et ses cailloux
  T.trait([[0, SOL - 3], [6, SOL - 4], [9, SOL - 10], [24, SOL - 10], [28, SOL - 4], [40, SOL - 2], [50, SOL]], 4);
  T.trait([[0, SOL], [127, SOL]], 8);
  for (const [x, y, l] of [[12, 3, 3], [44, 5, 5], [70, 2, 2], [90, 5, 4], [118, 3, 3]]) T.trait([[x, SOL + y], [x + l, SOL + y]], 5);
  // la boule d'herbes : elle roule derrière lui, rebondit, et le vent la reprend
  const x = -14 + p * 2.6, y = SOL - 8 - Math.abs(Math.sin((p / 16) * TOUR)) * 6, a = x / 46;
  if (x < 142) {
    const au = (u, r) => [x + Math.sin((u + a) * TOUR) * r, y - Math.cos((u + a) * TOUR) * r];
    if (T.hd) { // un fouillis de tiges : des boucles l'une dans l'autre, quelques brins qui dépassent
      T.cacher(arc(x, y, 7)); [[0, 7, 5.6], [0.17, 6.8, 4.2], [0.33, 7, 5], [0.42, 6.4, 3]].forEach(([d, u, w], i) => T.trait(arc(x + Math.sin((a + d) * TOUR) * 0.7, y - Math.cos((a + d) * TOUR) * 0.7, u, w, 0.04 * i, 0.93, a + d), 11 - i));
      for (const u of [0.1, 0.36, 0.58, 0.83]) T.trait(bezier(au(u, 6.4), au(u + 0.03, 7.6), au(u + 0.07, 8.4), au(u + 0.1, 9.6), 8), 8);
    } else { T.cacher(arc(x, y, 7)); T.trait(Array.from({ length: 60 }, (_, i) => au((i / 59) * 2.3, mel(7, 0.8, i / 59))), 11);
    for (const u of [0.1, 0.36, 0.58, 0.83]) T.trait([au(u, 7), au(u + 0.05, 9.5)], 8); }
  }
  // le cactus d'un seul trait : le tronc, un bras de chaque côté
  const f = (x, y, r, de, a) => arc(X + x, y, r, r, de, a);
  const D = [[X - 5, SOL - 1], [X - 5, 40], ...(T.hd ? [] : f(-9, 40, 0.1, 0, 0.1)), [X - 12, 40], ...f(-12, 35, 5, 0.5, 0.75), [X - 17, 26], ...f(-14, 26, 3, 0.75, 1.25), [X - 11, 33], ...f(-9, 33, 2, 0.75, 0.5), [X - 5, 35], [X - 5, 10], ...f(0, 10, 5, 0.75, 1.25), [X + 5, 28], ...f(9, 26, 2, 0.5, 0.25).map(([a, b]) => [a, b]), [X + 11, 19], ...f(14, 19, 3, 0.75, 1.25), [X + 17, 28], ...f(12, 28, 5, 0.25, 0.5), [X + 5, 33], [X + 5, SOL - 1]];
  T.cacher(D); T.trait(D, 15);
  T.trait([[X - 1, 11], [X - 1, SOL - 3]], 5, { tirets: [5, 3] }); T.trait([[X + 2, 14], [X + 2, SOL - 6]], 4, { tirets: [4, 4] });
  fin(T, 3, 9, mots?.[0] ?? 'NO TRACK', 3, 15); petit(T, 4, 29, mots?.[1] ?? 'ADD A TRACK', 8);
}
