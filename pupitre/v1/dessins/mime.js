// SOUND · MORPH, et le Live : la pieuvre mime quatre sons. Chacun a sa forme, au-dessus de sa molette ; à zéro, elle est
// elle-même. On en monte un : un bras s'allume, sa tête prend sa forme. Deux à la fois : une forme entre les deux. Tous les
// réglages du son bougent ensemble. Les quatre sons sont les quatre derniers qu'on a gardés.
import { lisse, mel, TOUR } from '../../ecrans-trait/toile.js';
import { bref, finADroite, auPlusGrand, grisMot, petitAuCentre } from '../../ecrans-trait/lettres.js';
import { regard, souple, tete } from '../../ecrans-trait/poulpe.js';
import { note, pas, secondes } from '../../ecrans-trait/musique.js';

const vers = (n) => ({ nom: `SOUND ${n}`, de: 0, a: 100, app: `la part du son gardé ${n} (modele/croiser.ts)`, clic: 'avant, après' });
export const FICHE = {
  titre: 'SOUND · MORPH', figure: 'la pieuvre mime quatre sons',
  molettes: [vers(1), vers(2), vers(3), vers(4)],
  donnees: [
    { cle: 'nom', quoi: 'le nom du son d’où l’on part', quand: 'quand il change' },
    { cle: 'sons', quoi: 'les noms des quatre derniers sons gardés', quand: 'quand on en garde un' },
    { cle: 'piste', quoi: 'la piste choisie', quand: 'quand elle change' },
    { cle: 't', quoi: 'les notes de la piste (elle respire à chacune)', quand: 'message note_jouee' },
  ],
  repos: { v: [0, 45, 0, 25], nom: 'ACID', sons: ['ROUND', 'REESE', 'WOBBLE', 'GLASS'], piste: 'BASS', t: secondes(3.2) },
  tourne: { actif: 0, v: [100, 0, 0, 0] },
  boucle: 32,
};
const N = 96, COU = 35, R = 12.5, BAS = 47;
/** Une ligne remise à N points égaux, d'un bout à l'autre. */
function egaliser(P, n = N) {
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const l = S.at(-1), Q = []; let k = 1; for (let i = 0; i <= n; i++) { const s = (l * i) / n; while (k < P.length - 1 && S[k] < s) k++; const f = (s - S[k - 1]) / (S[k] - S[k - 1] || 1); Q.push([mel(P[k - 1][0], P[k][0], f), mel(P[k - 1][1], P[k][1], f)]); } return Q;
}
/** Une forme fermée, tenue par le cou : `C` son milieu, `r(a)` son rayon à l'angle `a` (en tours, 0 en haut) ; elle s'ouvre en bas. */
const autour = (h, r, creux = 0) => { const P = []; for (let i = 0; i <= 240; i++) { const a = 0.5 + creux + ((1 - 2 * creux) * i) / 240, q = r(a % 1); P.push([Math.sin(a * TOUR) * q, h - Math.cos(a * TOUR) * q]); } return P; };
const branches = (n, grand, petit) => (a) => { const u = (((a * n) % 1) + 1) % 1, d = u < 0.5 ? u : 1 - u, A = Math.PI / n, t = d * 2 * A; return (grand * petit * Math.sin(A)) / (petit * Math.sin(A - t) + grand * Math.sin(t)); };
/** Les quatre formes, à la taille du logo (cou en [0, 0], vers le haut négatif) : l'étoile, le carré, le triangle, le cœur. */
const COEUR = [[-3, 0], [-9.5, -6], [-15, -12.5], [-16, -19], [-13, -24.5], [-7.5, -26.5], [-2.5, -24.5], [0, -20.5]];
const FORMES = [
  [[-3, 0], ...autour(-14, branches(5, 16.6, 9.2)).slice(7, -7), [3, 0]],
  [[-3, 0], [-12.6, 0], [-12.6, -26.4], [12.6, -26.4], [12.6, 0], [3, 0]],
  [[-3, 0], [-16.4, 0], [0, -30], [16.4, 0], [3, 0]],
  [...souple(COEUR, 10), ...souple(COEUR.map(([x, y]) => [-x, y]).reverse(), 10).slice(1)],
].map((P) => egaliser(P));
const ELLE = egaliser(tete({ x: 0, y: 0, r: 11 }, 24));
/** Le petit modèle, au-dessus de sa molette. */
const MODELES = [
  (x, y) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TOUR, q = i % 2 ? 2.7 : 6; return [x + Math.sin(a) * q, y + 0.6 - Math.cos(a) * q]; }),
  (x, y) => [[x - 4, y - 4], [x + 4, y - 4], [x + 4, y + 4], [x - 4, y + 4], [x - 4, y - 4]],
  (x, y) => [[x, y - 5], [x + 5, y + 4], [x - 5, y + 4], [x, y - 5]],
  (x, y) => [[x, y + 5], [x - 5, y], [x - 5, y - 2.5], [x - 3.5, y - 4], [x - 1.5, y - 4], [x, y - 2.5], [x + 1.5, y - 4], [x + 3.5, y - 4], [x + 5, y - 2.5], [x + 5, y], [x, y + 5]],
];

export function dessiner(T, { v, actif, nom, sons, piste = 'BASS' }, t) {
  const libre = actif < 0, somme = v.reduce((a, b) => a + b, 0), part = v.map((x) => x / Math.max(100, somme)), reste = 1 - part.reduce((a, b) => a + b, 0), q = note(piste, t), coup = q.f * Math.exp(-q.age * 0.55), p = pas(t);
  const C = { x: 64, y: COU + 0.8 * coup, r: R, ey: 1 - 0.035 * coup, ex: 1 + 0.045 * coup, rot: 0 }, k = R / 11;
  // ses quatre bras, chacun vers son modèle : il s'allume autant qu'elle l'imite. Ceux du dehors passent au-dessus des autres
  v.forEach((x, i) => {
    const X = 16 + i * 32, c = i < 2 ? -1 : 1, n = actif === i ? 15 : mel(libre ? 5 : 4, libre ? 15 : 9, lisse(part[i] * 1.6)), o = Math.sin((p / 16 + i * 0.25) * TOUR) * 0.8, E = [C.x + c * 3 * k, C.y], loin = i === 0 || i === 3;
    T.trait(souple(loin ? [E, [C.x + c * 8, C.y + 1.6], [C.x + c * 20, 33.5 + o], [C.x + c * 36, 32.5 - o], [C.x + c * 46, 36], [X, BAS - 7]] : [E, [C.x + c * 5.5, C.y + 4.5], [C.x + c * 11, C.y + 4 + o * 0.5], [X, BAS - 6]], 10), n);
    const M = MODELES[i](X, BAS); T.cacher(M); T.trait(M, actif === i ? 15 : x ? (libre ? 15 : 8) : libre ? 8 : 5);
    petitAuCentre(T, X, 58, bref(sons[i] ?? '-', 30), actif === i ? 15 : libre ? (x ? 12 : 7) : 3);
  });
  // sa tête : la sienne, tirée vers chaque forme autant qu'elle pèse
  const a = Math.cos(C.rot * TOUR), s = Math.sin(C.rot * TOUR), P = ELLE.map(([x, y], j) => { let u = x * reste, w = y * reste; for (let i = 0; i < 4; i++) if (part[i]) { u += FORMES[i][j][0] * part[i]; w += FORMES[i][j][1] * part[i]; } u *= k * C.ex; w *= k * C.ey; return [C.x + u * a - w * s, C.y + u * s + w * a]; });
  T.cacher(P); T.trait(P, 15);
  const fort = part.indexOf(Math.max(...part)), but = somme ? [-1.7, -0.8, 0.8, 1.7][actif >= 0 ? actif : fort] : 0;
  regard(T, C, 'ouverts', { du: but, dv: somme || actif >= 0 ? -1.4 : 0 });
  // d'où l'on part ; et, pendant qu'on tourne, de combien
  auPlusGrand(T, 1, 1, nom, 40, libre ? 15 : 6);
  if (actif >= 0) finADroite(T, 126, 1, String(v[actif]), 3, 15);
}
