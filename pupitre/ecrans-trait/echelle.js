// LA SCÈNE BUILD : une échelle vue d'en bas, posée contre rien. On la monte barreau par barreau : un par temps, puis un
// par croche, puis un par double croche ; tout en haut, il tend le bras et allume une étoile.
import { arc, bezier, borne, grille, hasard, lisse, mel, sur } from './toile.js';
import { court, fin, largeurFin } from './lettres.js';
import { coude, membre } from './plongeoir.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' };
export const FICHE = {
  titre: 'SCENE · BUILD', figure: 'une échelle vers une étoile',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (les barreaux, puis l’étoile au temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'BUILD', t: secondes(28.4) }, tourne: { t: secondes(8.8) }, boucle: 32,
};
const X = 96, FUITE = -2, DERNIER = 9, TEMPS = [4, 8, 12, 14, 16, 18, 19, 20, 21], ETOILE = [104, 6];
/** La hauteur du barreau k (il peut être entre deux), et la demi-largeur de l'échelle à la hauteur y. */
const rang = (k) => FUITE + 72 / (1 + 0.25 * k), demi = (y) => ((y - FUITE) / 72) * 27;

export function dessiner(T, { nom }, t) {
  nom = court(nom, 9);
  const p = ((pas(t) % 32) + 32) % 32;
  // où il en est : chaque barreau se prend d'un coup, juste sur le temps
  let k = 0; for (const q of TEMPS) k += lisse((p - q + 0.7) / 0.9);
  for (let i = 0; i < 14; i++) { const x = grille(hasard(i, 21) * 122) + 3, y = grille(hasard(i, 22) * 30) + 2; if (Math.hypot(x - ETOILE[0], y - ETOILE[1]) > 12 && Math.abs(x - X) > demi(y) + 4) T.pt(x, y, 5 + 4 * hasard(i, 23)); }
  for (const s of [-1, 1]) T.trait([[X + s * demi(72), 72], [X + s * demi(17), 17]], 8);
  for (let i = 0; i <= DERNIER; i++) { const y = grille(rang(i)), l = demi(y); T.trait([[X - l, y], [X + l, y]], i < k + 0.5 ? 9 : 5); }
  const la = p > 20.6, [ex, ey] = ETOILE;
  if (!la) {
    // de dos : une main et un pied montent, puis les autres
    const pair = (q, d) => { const n = Math.floor((k + d) / 2) * 2 - d; return q + n + 2 * lisse(k - n - 1); }, en = (q, u) => { const y = rang(q); return [X + u * demi(y), y]; };
    const g = pair(0, 0), d = pair(0, 1), hanche = en(k + 1.5, 0), cou = en(k + 3, 0), tete = en(k + 3.8, 0), r = Math.max(1.4, demi(tete[1]) * 0.24), main = (q) => Math.min(q + 4, DERNIER + 0.6);
    for (const [a, c, b] of [[hanche, en((k + g) / 2 + 1.1, -0.4), en(g, -0.34)], [hanche, en((k + d) / 2 + 1.1, 0.4), en(d, 0.34)], [cou, en((k + d) / 2 + 2.6, -0.52), en(main(d), -0.62)], [cou, en((k + g) / 2 + 2.6, 0.52), en(main(g), 0.62)]]) T.trait(T.hd ? membre(a, c, b) : [a, c, b], 15);
    T.trait([hanche, cou], 15); T.cacher(arc(...tete, r)); T.rond(...tete, r, 15);
  } else {
    // debout sur le dernier barreau, il tend le bras vers l'étoile
    const s = lisse((p - 20.6) / 1), y = grille(rang(DERNIER)) - 1, h = grille(y - 4 * s), c = grille(h - 4), b = lisse((p - 22.4) / 1.4);
    if (T.hd) {
      const S = [X, c + 0.9], E = [mel(X + 3.2, X + 5.4, b), mel(c + 4, c - 3.4, b)]; for (const q of [-1, 1]) { const P = [X + q * 2, y]; T.trait([...membre([X, h], coude([X, h], P, 2.24, -1), P), [P[0] + 0.9, P[1]]], 15); }
      T.trait([[X, h], [X, c - 0.7]], 15); T.trait(membre(S, [X - 2.6, c + 2], [X - 2.9, c + 4.2]), 15); T.trait(membre(S, [mel(X + 2.6, X + 3.4, b), mel(c + 2, c + 0.4, b)], E), 15); T.rond(X, c - 2.9, 2.1, 15);
    } else {
    T.trait([[X - 2, y], [X, h], [X + 2, y]], 15); T.trait([[X, h], [X, c]], 15); T.rond(X, c - 3, 2, 15);
    T.trait([[X, c + 0.5], [X - 3, c + 3]], 15); T.trait([[X, c + 0.5], [mel(X + 3, X + 5, b), mel(c + 3, c - 3, b)]], 15);
    }
  }
  // l'étoile : un point, qui s'allume au septième temps et brille à chaque temps
  const feu = p >= 24 ? 1 + 1.6 * Math.exp(-(p % 4) * 0.6) : 0;
  if (T.hd && feu) { const G = 2.6 + feu * 1.1, q = 0.6, P = []; for (let i = 0; i < 4; i++) { const a = sur(ex, ey, G, i / 4), z = sur(ex, ey, G, (i + 1) / 4), m = sur(ex, ey, q, (i + 0.5) / 4); P.push(...bezier(a, m, m, z, 10)); } T.cacher(P); T.trait(P, 15, { e: 0.85 }); for (let i = 0; i < 4; i++) T.trait([sur(ex, ey, G * 0.75, (i + 0.5) / 4), sur(ex, ey, G * 0.75 + feu * 0.7, (i + 0.5) / 4)], 4 + 4 * (feu - 1), { e: 0.8 }); }
  else if (!feu) T.pt(ex, ey, 9); else { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.trait([[ex + a, ey + b], [ex + a * (1.4 + feu), ey + b * (1.4 + feu)]], 15); T.pt(ex, ey, 15); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) T.pt(ex + 2 * a, ey + 2 * b, 6 * (feu - 0.6)); }
  const r = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 58 : 62)) ?? 2; fin(T, 2, 61 - 4 * r, nom, r, 15);
}
