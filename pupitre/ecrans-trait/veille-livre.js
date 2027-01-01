// LE REPOS, elle lit : on ne voit que la couverture du livre et ses yeux qui courent au-dessus. Une page se tourne, puis une
// autre ; les paupières tombent, la tête descend derrière le livre, qui se couche. Elle sursaute, et retrouve sa page.
import { TOUR, grille, lisse, mel } from './toile.js';
import { souple, tete, yeux } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'VEILLE', figure: 'la pieuvre lit',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'ou', quoi: 'où elle se met, de −1 à 1 : autre part à chaque fois', quand: 'quand la veille commence' }],
  repos: { v: [0, 0, 0, 0], ou: 0.4, t: secondes(32.6) }, tourne: { ou: -0.5, t: secondes(104) }, boucle: 128,
};
const cle = (p, K) => { let i = 0; while (i + 1 < K.length && K[i + 1][0] <= p) i++; const [a, x] = K[i], [b, y] = K[i + 1] ?? [a + 1, x]; return mel(x, y, lisse((p - a) / (b - a))); };

export function dessiner(T, { ou }, t) {
  const p = pas(t) % 128, X = grille(64 + ou * 40), souffle = Math.sin((p / 16) * TOUR) * 0.5;
  // elle s'endort de la soixantième à la cent quinzième double croche
  const sommeil = cle(p, [[0, 0], [58, 0], [74, 0.35], [78, 0.2], [96, 1], [113, 1], [115, -0.35], [119, 0], [128, 0]]), C = { x: X, y: 45 + sommeil * 11 + souffle, r: 13, rot: Math.max(0, sommeil) * 0.03, ey: 1 - Math.max(0, sommeil) * 0.1 };
  const lit = (p / 4) % 1, dort = p > 80 && p < 113, lourd = p > 66 && p < 72 || (p > 76 && p < 80) || (p > 13 && p < 14.2), tourne = [[28, 34], [50, 56]].find(([a, b]) => p >= a && p < b), u = tourne ? (p - tourne[0]) / 6 : -1;
  T.trait(tete(C), 10);
  yeux(T, C, { og: dort || lourd ? 0 : 1, od: dort || lourd ? 0 : 1, du: p > 113 && p < 119 ? 0 : tourne ? mel(3, -3, u) : mel(-3, 3, lit < 0.85 ? lit / 0.85 : 1 - (lit - 0.85) / 0.15), dv: p > 113 && p < 119 ? 1 : -1.5, n: 13 });
  // le livre ouvert, vu du dos ; il s'affaisse avec elle
  const h = mel(21, 13, Math.max(0, sommeil)), y = 60, e = mel(25, 29, Math.max(0, sommeil)), Q = (c) => [[X, y - h + 3], [X + c * e, y - h], [X + c * e, y - 3], [X, y]];
  // la tranche des pages, puis la page qui se tourne
  const tranche = (c) => souple([[X, y - h + 1], [X + c * 9, y - h - 2.5], [X + c * (e - 1), y - h - 2]]); T.cacher([...tranche(-1).reverse(), ...tranche(1), [X + e, y - 3], [X, y], [X - e, y - 3]]);
  for (const c of [-1, 1]) T.trait(tranche(c), 5);
  if (tourne) { const a = Math.cos(lisse(u) * Math.PI), z = Math.sin(lisse(u) * Math.PI); T.trait(souple([[X, y - h + 1], [X + a * 10, y - h - 3 - z * 4], [X + a * (e - 2), y - h - 2 - z * 7]]), 9); }
  for (const c of [-1, 1]) { T.trait(Q(c), 7); }
  T.trait([[X, y - h + 3], [X, y]], 7); T.trait([[X + 8, y - h * 0.62], [X + 16, y - h * 0.62 - 0.9]], 4); T.trait([[X + 8, y - h * 0.62 + 3], [X + 13, y - h * 0.62 + 2.4]], 4);
  // ses mains, repliées sur les bords
  for (const c of [-1, 1]) { const w = c > 0 && tourne ? Math.sin(u * Math.PI) * 4 : 0, by = y - h * 0.45 - w; T.trait(souple([[X + c * (e + 1), y - 1], [X + c * (e + 6), y - 4], [X + c * (e + 5), by - 1], [X + c * (e + 1), by - 3], [X + c * (e - 4), by]], T.hd ? 20 : 8), 10); }
}
