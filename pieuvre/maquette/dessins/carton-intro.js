// LA SCÈNE INTRO, AVEC ELLE : au loin, dans le noir, deux petits yeux. Elle vient vers nous, une brasse par temps, et colle
// son œil à la vitre, si près qu'on ne voit plus que lui. Il lit le nom, nous regarde, cligne.
import { arc, borne, grille, hasard, lisse, mel } from './toile.js';
import { court, fin, largeurFin } from './lettres.js';
import { nageuse, souple, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

/** Sans les points posés deux fois de suite, pour qu'une courbe passe sans accroc. */
const net = (P) => P.filter((q, i) => !i || Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) > 0.02);
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · INTRO', figure: 'la pieuvre colle son œil à la vitre',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (une brasse par temps, cinq en tout)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'INTRO', t: secondes(30) }, tourne: { t: secondes(12.6) }, boucle: 32,
};
const OEIL = [97, 28], PRES = 66;

export function dessiner(T, { nom: entier }, t) {
  const nom = court(entier, 9), p = ((pas(t) % 32) + 32) % 32, b = p % 4;
  // cinq brasses : elle s'élance sur le temps, puis glisse ; chacune la rapproche d'autant, en proportion
  let k = 0; for (let i = 0; i < 5; i++) k += (1 - (1 - borne((p - i * 4) / 3.7)) ** 2.4) / 5;
  const r = 3 * (PRES / 3) ** k, colle = p >= 19.6, choc = colle ? Math.exp(-(p - 19.6) * 0.9) : 0, flotte = (1 - k) * 2 * Math.sin((p / 8) * 2 * Math.PI);
  const C = { x: OEIL[0] - 5 + (r - 3) * 0.52, y: OEIL[1] + 1.318 * r + flotte, r, rot: 0.03 * (1 - k) * Math.sin((p / 8) * 2 * Math.PI) };
  // ce qui flotte dans l'eau, et s'écarte quand elle approche
  for (let i = 0; i < 12; i++) { const x = hasard(i, 31) * 124 + 2, y = hasard(i, 32) * 40 + 2; if (Math.hypot(x - C.x, y - OEIL[1]) > r * 1.15 + 3) T.pt(x, y, 4 + 4 * hasard(i, 33)); }
  if (r < 24) nageuse(T, C, { elan: b < 1.2 ? 1 - b / 1.2 : borne((b - 1.6) / 2.4), phase: p / 8, long: 24, humeur: 'vide', cache: true });
  else { const P = T.hd ? souple(net(tete(C)), 5) : tete(C); T.cacher(P); T.trait(P, 15); }
  // ses yeux : de plus en plus grands ; à la fin, un seul, qui regarde le nom, puis nous, et cligne
  const l = Math.max(1, grille((2 * r) / 11 + (colle ? 2 : 0))), va = colle ? lisse((p - 22) / 1) - lisse((p - 26) / 1) : 0, du = -8 * va, dv = 5 * va, clos = p > 27.4 && p < 28.3;
  if (r < 7) for (const s of [-1, 1]) T.pt(grille(C.x + s * 0.45 * r), grille(C.y - 1.318 * r), 15); else yeux(T, C, { l, du: (du * 11) / r, dv: (-dv * 11) / r, og: clos ? 0 : 1, od: clos ? 0 : 1 });
  // le choc sur la vitre : quatre petits traits autour de l'œil
  if (choc > 0.2) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const d = 10 + 6 * (1 - choc); T.trait([[OEIL[0] + u * d, OEIL[1] + v * d], [OEIL[0] + u * (d + 4), OEIL[1] + v * (d + 4)]], 15 * choc); }
  // en haute définition : la vitre garde la trace de l'œil qui s'y appuie
  if (T.hd && colle) { const a = lisse((p - 19.6) / 1.2), x = OEIL[0] + du * 0.9, y = OEIL[1] + dv * 0.9; T.trait(arc(x, y, mel(9, 13.5, a), mel(9, 13, a), 0.05, 0.36), 6 * a); T.trait(arc(x, y, mel(9, 13.5, a), mel(9, 13, a), 0.55, 0.86), 6 * a); }
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 56 : 63)) ?? 2; fin(T, 2, 61 - 4 * R, nom, R, 15);
}
