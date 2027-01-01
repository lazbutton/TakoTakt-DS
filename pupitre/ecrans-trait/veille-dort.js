// LE REPOS, elle dort : dans un coquillage trop petit, la moitié du dessus posée sur la tête comme un chapeau. Elle pique du
// nez, tout doucement ; le chapeau glisse, elle se redresse d'un coup, regarde autour d'elle, et se rendort.
import { TOUR, arc, grille, lisse, mel } from './toile.js';
import { place, souple, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre dort dans un coquillage trop petit',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'ou', quoi: 'où elle se met, de −1 à 1 : autre part à chaque fois', quand: 'quand la veille commence' }],
  repos: { v: [0, 0, 0, 0], ou: -0.4, t: secondes(62) }, tourne: { ou: 0.7, t: secondes(88) }, boucle: 128,
};
/** Une valeur qui va d'un moment à l'autre : [[pas, valeur], …]. */
const cle = (p, K) => { let i = 0; while (i + 1 < K.length && K[i + 1][0] <= p) i++; const [a, x] = K[i], [b, y] = K[i + 1] ?? [a + 1, x]; return mel(x, y, lisse((p - a) / (b - a))); };

export function dessiner(T, { ou }, t) {
  const p = pas(t) % 128, X = grille(64 + ou * 40), souffle = Math.sin((p / 16) * TOUR), sol = 58;
  const rot = cle(p, [[0, 0], [16, 0], [76, 0.075], [79, -0.02], [84, 0], [128, 0]]), saut = cle(p, [[0, 0], [75, 0], [78, 3], [82, 0], [128, 0]]);
  const eveil = p > 77 && p < 104 && !(p > 90 && p < 91.5), du = cle(p, [[0, 0], [82, 0], [84, -2], [89, -2], [92, 2.4], [99, 2.4], [102, 0], [128, 0]]);
  const C = { x: X, y: 47 - saut, r: 11, rot, ex: 1.02 - 0.02 * souffle, ey: 0.9 + 0.035 * souffle };
  // ses bras débordent de chaque côté ; le bout de l'un remue en rêvant
  const reve = Math.max(0, Math.sin((p / 128) * TOUR * 3)) * Math.sin((p / 4) * TOUR) * (eveil ? 0 : 1.2);
  const cote = (c, f) => souple([[X + c * 3, C.y], [X + c * 9, 45], [X + c * 13, 41], [X + c * 19, 42], [X + c * 22, 52], [X + c * 26, 57], [X + c * 31, 55 - f], [X + c * 34, 56 - f * 1.6]]);
  T.trait(tete(C), 10); yeux(T, C, { og: eveil ? 1 : 0, od: eveil ? 1 : 0, du, n: 13 });
  // le bas du coquillage passe devant elle, ses bras par-dessus le bord
  const bas = arc(X, 45, 18, 12, 0.25, 0.75), rebord = Array.from({ length: 37 }, (_, i) => [X - 18 + i, 45 - 1.8 * Math.abs(Math.sin((i / 36) * Math.PI * 5))]); T.cacher([...bas, ...rebord]); T.trait(bas, 7); T.trait(rebord, 7);
  for (const c of [-2, -1, 0, 1, 2]) T.trait([[X + c * 2, 55], [X + c * 6.4, 48]], 4);
  for (const [c, f] of [[-1, 0], [1, reve]]) { const P = cote(c, f).filter(([x]) => Math.abs(x - X) > 9); T.trait(P, 10); }

  // le haut, sur sa tête : il penche avec elle, avec un peu de retard
  const [hx, hy] = place(C, 0, 25.2), a = rot * 1.5, c = Math.cos(a * TOUR), s = Math.sin(a * TOUR), P = (u, v) => [hx + u * c - v * s, hy + u * s + v * c];
  const dome = arc(0, 0, 14, 9, -0.25, 0.25).map(([u, v]) => P(u, v)), bord = Array.from({ length: 31 }, (_, i) => P(-14 + (28 * i) / 30, 1.6 * Math.abs(Math.sin((i / 30) * Math.PI * 5)))); T.cacher([...dome, ...bord.slice().reverse()]);
  T.trait(dome, 8); T.trait(bord, 8); for (const k of [-1, 0, 1]) T.trait([P(k * 1.6, -7), P(k * 5.6, -1)], 4);
  T.trait([[X - 44, sol + 2], [X - 24, sol + 2]], 3); T.trait([[X + 12, sol + 2], [X + 46, sol + 2]], 3);
}
