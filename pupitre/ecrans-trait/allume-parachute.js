// L'ALLUMAGE, d'une autre façon : elle descend du ciel, toute petite sous son parachute, se pose, et grandit d'un coup. La toile
// s'en va dans le vent et découvre le nom. Gravé dans la carte : moins de deux secondes.
import { arc, bezier, borne, lisse, mel } from './toile.js';
import { bras, souple, tete, yeux } from './poulpe.js';
import { DUREE, LOGO, moment, nom, versLogo } from './allume-encre.js';
import { secondes } from './musique.js';

const RIEN = { nom: '' }, POSE = 8.4;
export const FICHE = {
  titre: 'À L’ALLUMAGE · CHUTE', figure: 'elle atterrit en parachute',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: secondes(8) }, tourne: { t: secondes(11.4) }, boucle: DUREE,
};
/** La toile, posée sur (x, y), le milieu de son bord ; `a` : elle penche ; `g` : gonflée (1) ou vide (0). Rend ses quatre attaches. */
function toile(T, x, y, a, g) {
  const c = Math.cos(a), s = Math.sin(a), q = ([u, v]) => [x + u * c - v * s, y + u * s + v * c], H = 16 * mel(0.45, 1, g), W = 21, haut = arc(0, 0, W, H, 0.75, 1.25), X = [-W, -W / 2.6, W / 2.6, W];
  const bas = [2, 1, 0].flatMap((i) => { const u = X[i], v = X[i + 1], m = (u + v) / 2; return bezier([v, 0], [mel(v, m, 0.4), -3.4 * g - 1], [mel(u, m, 0.4), -3.4 * g - 1], [u, 0], 8); });
  const P = [...haut, ...bas].map(q); T.cacher(P); T.trait(P, 15);
  for (const u of [X[1], X[2]]) T.trait(bezier([u, -0.5], [u * 1.05, -H * 0.6], [u * 0.6, -H * 0.95], [0, -H], 10).map(q), 7);
  return X.map((u) => q([u, 0]));
}
/** Un bras levé, qui tient ses cordes : une jambe qui pend et balance, puis la main. */
const main = (C, c, [mx, my], v) => souple([[C.x + c * 1.9, C.y], [C.x + c * 2.6 - v * 0.6, C.y + 6], [C.x + c * 5 - v * 0.8, C.y + 6.5], [C.x + c * 7, C.y + 1.5], [mx - c * 0.3, my + 5], [mx, my]]);
export function dessiner(T, _, t) {
  const p = moment(t), tombe = borne(p / POSE), age = p - POSE, vent = Math.sin(p * 1.05 + 0.4) * (1 - tombe * 0.75);
  const x = mel(70, 24, lisse(tombe * 0.9 + 0.1 * tombe)) + vent * 7, y = mel(-6, LOGO.y + 3, tombe), a = vent * 0.22;
  if (age < 0) {
    const C = { x, y, r: 7, rot: a / 9 }, A = toile(T, x + a * 16, y - 21, a, 1), m = (c) => [x + c * 10.5 + a * 6, y - 9 + c * a * 5];
    for (const [i, c] of [[0, -1], [1, -1], [2, 1], [3, 1]]) T.trait([A[i], m(c)], 7);
    const [D, P] = versLogo(C, main(C, -1, m(-1), vent), main(C, 1, m(1), vent), 0); T.cacher(tete(D)); T.trait(P, 15); yeux(T, D, { l: 2, ecart: 4.2, dv: -1 }); return;
  }
  // posée : elle s'écrase un peu, puis grandit d'un coup et dépasse
  const k = age > 7 ? 1 : 1 - Math.exp(-age * 1.1) * Math.cos(age * 1.5), C = { x: 24, y: LOGO.y + 3, r: 6.4, ex: 1.25, ey: 0.8 }, m = (c) => [24 + c * 13, 47];
  const [D, P] = versLogo(C, bras(C, -1, { main: m(-1), sol: 51 }), bras(C, 1, { main: m(1), sol: 51 }), k);
  // la toile file dans le vent, au-dessus du nom
  const f = age / 7.4, X = mel(24, 150, f ** 1.25), Y = mel(25, 21, lisse(f * 2)) - 5 * lisse(f * 2 - 1);
  T.trait(P, 15);
  yeux(T, D, age > 8.6 && age < 9.3 ? { og: 0, od: 0 } : { du: 2 * lisse(age / 2) * (1 - lisse((age - 6) / 1.5)), dv: 1.5 * lisse(age / 2) * (1 - lisse((age - 6) / 1.5)) });
  if (f < 1) { const A = toile(T, X, Y, 0.2 + 0.25 * Math.sin(p * 1.1), mel(0.4, 1, Math.abs(Math.sin(p * 0.7)))); for (const i of [0, 3]) T.trait(bezier(A[i], [A[i][0] - 2, A[i][1] + 1], [A[i][0] - 6, A[i][1] + 2], [A[i][0] - 9, A[i][1] + 0.5], 8), 6); }
  nom(T, (i) => (age > 9 ? 1 : (X - 62 - i * 10) / 8));
}
