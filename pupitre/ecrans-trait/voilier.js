// LA SCÈNE OUTRO : un voilier s'éloigne. Il rapetisse, passe sous l'horizon, la coque d'abord ; il ne reste que le haut de
// sa voile, et son sillage qui s'efface.
import { bezier, borne, grille, lisse, mel } from './toile.js';
import { finADroite, largeurFin } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · OUTRO', figure: 'un voilier qui s’en va',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (le voilier s’éloigne, la houle au temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'OUTRO', t: secondes(7.6) }, tourne: { t: secondes(30) }, boucle: 32,
};
const HORIZON = 25, ROUTE = bezier([20, 60], [66, 54], [22, 34], [82, 25], 80);

export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32, k = 1 - (1 - borne(p / 24)) ** 1.7, i = Math.round(k * 80), j0 = Math.min(79, Math.floor(k * 80)), [x, y] = T.hd ? [0, 1].map((q) => mel(ROUTE[j0][q], ROUTE[j0 + 1][q], k * 80 - j0)) : ROUTE[i], g = mel(1, 0.34, k ** 0.8), grand = g > 0.52, sombre = lisse((p - 17) / 8) * 5.5;
  // il monte et descend sur la houle ; ses sommets restent sur les points
  const bx = grille(x), by = grille(y + sombre + (grand || T.hd ? Math.sin((p / 8) * 2 * Math.PI) * (T.hd ? g ** 2 : 1) : 0)), M = (P) => P.map(([u, w]) => [bx + grille(u * g), by + grille(w * g)]);
  T.trait(T.hd ? [[-1, HORIZON], [129, HORIZON]] : [[0, HORIZON], [127, HORIZON]], 9);
  // le sillage : deux traits qui s'écartent en s'éloignant de lui, et s'effacent
  for (const q of [-1, 1]) { const S = []; for (let j = 0; j <= i - 3; j++) { const [a, b] = ROUTE[j]; S.push([a + q * (1 + (i - j) * 0.09), b + q * (i - j) * 0.03]); } if (S.length > 1) T.trait(S, (u) => mel(3, mel(9, 4, lisse((p - 22) / 6)), u), { tirets: [7, 4, -p] }); }
  // la houle : quelques traits, plus longs de près
  [[8, 33, 6], [112, 31, 7], [96, 36, 9], [6, 44, 10], [54, 47, 0], [118, 40, 8]].forEach(([a, b, l], j) => { if (l) { const o = grille(Math.sin(p * 0.39 + j * 1.7) * 2); T.trait([[a + o - l / 2, b], [a + o + l / 2, b]], 5); } });
  // le voilier ; passé l'horizon, on n'en voit que ce qui dépasse
  if (sombre > 0.4) T.fenetre(0, 0, 127, HORIZON - 1);
  const coque = M([[-15, -5], [16, -5], [10, 1], [-11, 1], [-15, -5]]), voiles = grand ? [M([[0, -37], [0, -9], [-14, -9], [0, -37]]), M([[0, -32], [13, -9], [0, -9]])] : [M([[0, -36], [12, -5], [-12, -5], [0, -36]])];
  if (T.hd) {
    // la coque ronde, les voiles gonflées, le mât qui descend jusqu'au pont ; le même bateau jusqu'au bout
    const mou = 1.6 + 0.5 * Math.sin((p / 8) * 2 * Math.PI), c = M([[-15, -5], ...bezier([-15, -5], [-13.5, -0.5], [-11, 1.4], [-6, 1.4], 10), [6, 1.4], ...bezier([6, 1.4], [11, 1.4], [14.5, -1.5], [16.5, -5.6], 10), ...bezier([16.5, -5.6], [8, -4.6], [-6, -4.8], [-15, -5], 12)]);
    const gv = M([...bezier([0, -36], [-4 - mou, -26], [-10 - mou, -16], [-13.6, -9], 14), ...bezier([-13.6, -9], [-9, -8.2], [-4, -8.2], [0, -8.6], 8)]), fo = M([...bezier([0, -32], [6 + mou, -24], [10 + mou, -15], [13, -8.6], 14), ...bezier([13, -8.6], [9, -8], [4, -8], [0, -8.6], 8)]);
    for (const f of [c, gv, fo]) T.cacher(f); T.trait(M([[0, -37.5], [0, -5]]), 15); for (const f of [c, gv, fo]) T.trait(f, 15);
  } else
  for (const f of [coque, ...voiles]) T.cacher(f); if (!T.hd) for (const f of [coque, ...voiles]) T.trait(f, 15);
  T.fenetre();
  const r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= 66) ?? 2; finADroite(T, 125, 61 - 4 * r, nom, r, grille(mel(15, 9, lisse((p - 24) / 6))));
}
