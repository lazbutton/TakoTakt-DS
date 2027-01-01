// LA SCÈNE VERSE : un petit marcheur sur un sentier, dans les collines. Il marche au temps, passe derrière une crête,
// reparaît plus loin, plus petit, et s'arrête sur la dernière, contre le ciel. Derrière lui, le sentier reste clair.
import { arc, bezier, borne, grille, lisse, mel } from './toile.js';
import { finADroite, largeurFin } from './lettres.js';
import { coude, membre } from './plongeoir.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · VERSE', figure: 'un marcheur sur un sentier',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (ses pas)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'VERSE', t: secondes(29) }, tourne: { t: secondes(3.2) }, boucle: 32,
};
const cloche = (x, c, l) => 1 - Math.exp(-(((x - c) / l) ** 2));
/** De la plus lointaine à la plus proche : la crête, son gris, le sentier, sa largeur, la taille du marcheur, quand il y est (en pas). */
const COLLINES = [
  { crete: (x) => 23 + 15 * cloche(x, 26, 27), n: 7, sentier: bezier([66, 45], [8, 42], [58, 32], [26, 23], 60), l: [2.4, 0.4], h: [7, 6], de: 19.5, a: 28 },
  { crete: (x) => 35 + 11 * cloche(x, 94, 32), n: 10, sentier: bezier([62, 57], [122, 52], [60, 45], [94, 35], 60), l: [4.5, 1.6], h: [10, 8], de: 9.5, a: 18 },
  { crete: (x) => 48 + 9 * cloche(x, 28, 34), n: 15, sentier: bezier([100, 78], [80, 60], [4, 68], [27, 49], 60), l: [13, 3.4], h: [15, 11], de: -1.5, a: 8 },
];
/** Le même en haute définition : une tête ronde, des genoux, des bras qui balancent. `c` : le côté où il va. */
function marcheurFin(T, x, y, h, o, c) {
  const l = h * 0.235, H = [x + c * h * 0.02, y - h * 0.45], S = [x + c * h * 0.05, y - h * 0.7], r = h * 0.125, e = h * 0.2 * o, pas = (s) => [x + s * e * c, y - Math.max(0, -s * o) * 0], O = { e: Math.min(1, 0.62 + h * 0.03) };
  for (const s of [-1, 1]) { const p = pas(s); T.trait([...membre(H, coude(H, p, l, -c), p), [p[0] + c * h * 0.06, p[1]]], 15, O); }
  T.trait([H, S, [x + c * h * 0.06, y - h + 2 * r]], 15, O);
  for (const s of [-1, 1]) { const m = [S[0] - s * c * h * 0.16 * o + c * h * 0.03, S[1] + h * 0.25]; T.trait(membre(S, coude(S, m, h * 0.14, c), m), 15, O); }
  const t = [x + c * h * 0.07, y - h + r]; T.cacher(arc(...t, r)); T.rond(...t, r, 15, O);
}
/** Le marcheur, les pieds en (x, y), haut de h ; `o` : l'ouverture de ses jambes, de −1 à 1. */
function marcheur(T, x, y, h, o, n = 15, devant = true) {
  x = grille(x); y = grille(y); const hanche = y - h * 0.42, cou = grille(y - h * 0.8), e = o * h * 0.24;
  if (devant) T.cacher([[x - 2.5, y + 0.5], [x - 2.5, cou - 3], [x + 2.5, cou - 3], [x + 2.5, y + 0.5]]);
  T.trait([[x - e, y], [x, hanche]], n); T.trait([[x + e, y], [x, hanche]], n); T.trait([[x, hanche], [x, cou]], n);
  if (h >= 10) { T.trait([[x, cou + 1.5], [x + e * 0.9, hanche + 0.5]], n); T.rond(x, cou - 2, h > 13 ? 2 : 1.4, n); } else { T.pt(x, cou - 1, n); T.pt(x, cou - 2, n); T.pt(x + 1, cou - 1, n); T.pt(x + 1, cou - 2, n); }
}

export function dessiner(T, { nom }, t) {
  const p = ((pas(t) % 32) + 32) % 32;
  for (const c of COLLINES) {
    const S = []; for (let x = -1; x <= 129; x++) S.push([x, c.crete(x)]);
    T.cacher([...S, [129, 70], [-1, 70]]);
    T.trait(S, c.n);
    // le sentier : ses deux bords, clairs jusqu'au marcheur ; au loin, un seul trait
    const k = borne((p - c.de) / (c.a - c.de)), N = c.sentier.length - 1, tout = (s) => c.sentier.map(([x, y], i) => { const l = (s * mel(...c.l, i / N)) / 2, [a, b] = c.sentier[Math.max(0, i - 1)], [e, f] = c.sentier[Math.min(N, i + 1)], d = Math.hypot(e - a, f - b); return [x - ((f - b) / d) * l * 1.25, y + ((e - a) / d) * l * 0.8]; }), bord = (s) => tout(s).filter(([x, y]) => y > c.crete(x) + 0.8);
    const n = (u) => (u < k ? 15 : 6);
    if (T.hd) for (const s of c.l[0] > 3 ? [-1, 1] : [0]) { const B = s ? tout(s) : c.sentier, i = Math.round(k * N), dehors = ([x, y]) => y > c.crete(x) + 0.2; if (k < 1) T.trait(B.slice(i).filter(dehors), 6); if (k > 0) T.trait(B.slice(0, i + 1).filter(dehors), 15); }
    else if (c.l[0] > 3) { T.trait(bord(-1), n); T.trait(bord(1), n); } else T.trait(c.sentier, n);
    if (p >= c.de && (p < c.a + 1.4 || c === COLLINES[0])) {
      const ou = k * N, i0 = Math.min(N - 1, Math.floor(ou)), [x, y] = T.hd ? [0, 1].map((q) => mel(c.sentier[i0][q], c.sentier[i0 + 1][q], ou - i0)) : c.sentier[Math.round(ou)], vers = c.sentier[Math.min(N, i0 + 3)][0] < c.sentier[Math.max(0, i0 - 2)][0] ? -1 : 1, arrive = k >= 1, suit = p - c.a;
      // passé la crête, il descend derrière : la colline l'a déjà caché, il s'enfonce
      if (T.hd) { if (arrive && c !== COLLINES[0]) { T.fenetre(0, 0, 127, c.crete(x) - 0.6); marcheurFin(T, x, y + suit * c.h[1] * 0.75, c.h[1], 0.5, vers); T.fenetre(); } else marcheurFin(T, x, y - 0.4, mel(...c.h, k), arrive ? 0.7 : Math.sin((p / 2) * Math.PI), vers); }
      else if (!arrive || c === COLLINES[0]) marcheur(T, x, y - 0.4, mel(...c.h, k), arrive ? 0.7 : Math.sin((p / 2) * Math.PI));
      else { T.fenetre(0, 0, 127, Math.ceil(c.crete(x)) - 1); marcheur(T, x, y + suit * c.h[1] * 0.75, c.h[1], 0.5, 15, false); T.fenetre(); }
    }
  }
  const r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 60 : 78)) ?? 2; finADroite(T, 125, 3, nom, r, Math.max(1, grille(15 * borne((p + 1) / 4))));
}
