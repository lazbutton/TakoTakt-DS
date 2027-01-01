// LIVE : un mobile. Les quatre effets du morceau pendent à l'aplomb des quatre molettes. À zéro, chacun est le même
// cercle ; en montant, le filtre le coupe, l'écho le répète, la réverbe l'étend, la distorsion le hérisse. Le poids de
// chacun penche les tiges, et tout se balance au tempo.
import { arc, borne, cadre, grille, mel, sur, TOUR } from './toile.js';
import { bref, fin, finADroite, grisMot, largeurFin, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { mini } from './poulpe.js';
import { pas, secondes } from './musique.js';

const dose = (nom, n) => ({ nom, de: 0, a: 100, app: `live_dose(${n}, 0 à 1)`, clic: 'revient à zéro' });
export const FICHE = {
  titre: 'LIVE · EFFECTS', figure: 'un mobile',
  molettes: [dose('FILTER', 0), dose('ECHO', 1), dose('REVERB', 2), dose('DIST', 3)],
  donnees: [
    { cle: 'scene', quoi: 'le nom de la scène qui joue', quand: 'quand elle change' },
    { cle: 'suite', quoi: 'le nom de la scène qui vient', quand: 'quand elle change' },
    { cle: 'reste', quoi: 'les mesures avant elle', quand: 'à chaque mesure' },
    { cle: 't', quoi: 'la position du morceau (le temps de la mesure, le balancement)', quand: 'message position' },
  ],
  repos: { v: [64, 45, 55, 62], scene: 'DROP', suite: 'BREAK', reste: 6, t: secondes(4.4) },
  tourne: { actif: 1, v: [64, 72, 55, 62], t: secondes(8.4) },
  boucle: 32,
};

const R = 8;

/** Les quatre formes, pendues par le haut du cercle en (x, y) ; `v` la dose, `n` le gris. */
const FORMES = [
  (T, x, y, v, n) => { // le filtre : ce qui passe au-dessus de la coupure s'en va
    const h = Math.round(mel(0, 2 * R - 2, v)), c = [x, y + R], a = Math.acos((R - h) / R) / TOUR;
    if (!h) { T.rond(...c, R, n); return; }
    T.trait(arc(...c, R, R, -a, a), n * 0.42, { tirets: [1, 1.2] });
    T.trait([[x, y], [x, y + h]], n * 0.42); T.trait([sur(...c, R, a), sur(...c, R, -a)], n); T.trait(arc(...c, R, R, a, 1 - a), n);
  },
  (T, x, y, v, n) => { // l'écho : le même, encore, et plus faible
    const q = Math.ceil(v * 6);
    for (let k = q; k >= 0; k--) { const c = [x + (k < 3 ? k * 4 : 8 + (k - 2) * 3), y + R], g = k ? n * 0.8 * (0.42 + 0.4 * v) ** (k - 1) * borne(v * 6 - k + 1) : n; if (g < 1.6) continue; T.cacher(arc(...c, R)); T.rond(...c, R, g); }
  },
  (T, x, y, v, n) => { // la réverbe : il s'étend, de moins en moins net
    const c = [x, y + R], r = mel(R, 2, borne(v * 4));
    T.rond(...c, r, n);
    for (let k = 1; k <= 3; k++) { const g = n * borne(v * 4.4 - k * 1.1 + 0.8) * [0.76, 0.5, 0.3][k - 1]; if (g > 1.6) T.rond(...c, 2 + k * 3, g); }
    if (r < R - 0.6) T.trait([[x, y], [x, y + R - r]], n * 0.42);
  },
  (T, x, y, v, n) => { // la distorsion : il se hérisse. Les creux tombent sur la grille, à un demi-point près
    const c = [x, y + R]; if (v < 0.02) { T.rond(...c, R, n); return; }
    const m = (q) => grille(q * 2) / 2, r = R - 5.6 * v ** 0.8, a = m(r * 0.383), b = m(r * 0.924), d = mel(5.66, 6, borne(v * 3)), q = [[0, -R], [a, -b], [d, -d], [b, -a]], pts = [];
    for (let k = 0; k <= 16; k++) { const [u, w] = q[k % 4], t = (k >> 2) % 4; pts.push(t === 0 ? [u, w] : t === 1 ? [-w, u] : t === 2 ? [-u, -w] : [w, -u]); }
    T.trait(pts.map(([u, w]) => [c[0] + u, c[1] + w]), n);
  },
];

/** Une tige : un fil de fer cintré, tenu en `p`. */
function tige(T, a, p, b, n) {
  const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40, x = mel(a[0], b[0], u), k = x < p[0] ? (p[0] - x) / (p[0] - a[0]) : (x - p[0]) / (b[0] - p[0]), y = x < p[0] ? a[1] : b[1]; pts.push([x, p[1] + (y - p[1]) * k * k]); }
  T.trait(pts, n);
}

export function dessiner(T, { v, actif, scene, suite, reste }, t) {
  const doses = v.map((x) => x / 100), temps = Math.floor(pas(t) / 4) % 4;
  const libre = actif < 0, part = (i) => (libre || actif === i ? 1 : 0.42), fil = libre ? 6 : 3, fer = libre ? 12 : 6;
  // chaque tige penche du côté le plus lourd
  const w = doses.map((v) => 0.55 + v), penche = (g, d, l) => grille(borne((d - g) / (g + d), -1, 1) * l);
  const tA = penche(w[0] * 1.9, w[1] + w[2] + w[3], 5), tB = penche(w[1] * 2, w[2] + w[3], 4), tC = penche(w[2], w[3], 5);
  // au repos, chaque bout a sa place ; puis il se balance autour d'elle, deux temps par aller et retour
  const place = (sA, sB, sC) => { const pA = [40, 5], a1 = [16, 8 - tA - sA], a2 = [64, 8 + tA + sA], pB = [64, a2[1] + 6], b1 = [48, pB[1] + 3 - tB - sB], b2 = [96, pB[1] + 3 + tB + sB], pC = [96, b2[1] + 6], c1 = [80, pC[1] + 3 - tC - sC], c2 = [112, pC[1] + 3 + tC + sC]; return { pA, a1, a2, pB, b1, b2, pC, c1, c2 }; };
  const bal = (d) => Math.sin(((pas(t) - 4.4) / d) * 2 * Math.PI), { pA, a1, a2, pB, b1, b2, pC, c1, c2 } = place(0.7 * bal(16), 1 * bal(8), -1.2 * bal(8)), fixe = place(0, 0, 0), bas = [fixe.a1, fixe.b1, fixe.c1, fixe.c2];
  for (const q of [[[40, 0], pA], [a2, pB], [b2, pC]]) T.trait(q, fil);
  tige(T, a1, pA, a2, fer); tige(T, b1, pB, b2, fer); tige(T, c1, pC, c2, fer);
  [a1, b1, c1, c2].forEach(([x, y], i) => {
    const h = y + [6, 5, 5, 5][i], n = 15 * part(i);
    T.trait([[x, y], [x, h]], actif === i ? 15 : fil); FORMES[i](T, x, h, doses[i], n);
    const ou = bas[i][1] + [6, 5, 5, 5][i] + 2 * R + 5, l = largeurPetit(FICHE.molettes[i].nom) / 2 + 1; T.cacher([[x - l, ou - 1], [x + l, ou - 1], [x + l, ou + 5], [x - l, ou + 5]]); // tout à fond, un cercle voisin passerait sur le mot
    petitAuCentre(T, x, ou, FICHE.molettes[i].nom, grisMot(actif, i));
  });
  // en haut, ce qui vient et dans combien de mesures ; en bas, ce qui joue, ou la valeur qu'on tourne
  finADroite(T, 126, 1, String(reste).padStart(2, '0'), 4, 15);
  const vient = bref(suite, 36), l = largeurPetit(vient) + 6; T.trait(cadre(103 - l, 1, l, 9), 7); petit(T, 106 - l, 3, vient, 7);
  for (let k = 0; k < 4; k++) T.pt(108 + k * 6, 21, k === temps ? 15 : 5);
  if (libre) { if (largeurFin(scene, 3, 2) <= 66) fin(T, 1, 50, scene, 3, 15, 2); else if (largeurFin(scene, 2) <= 66) fin(T, 1, 54, scene, 2, 15); else petit(T, 1, 57, scene, 15); } else fin(T, 1, 42, String(Math.round(doses[actif] * 100)), 5, 15);
}

/** La pieuvre cachée : elle se laisse descendre par le fil, attrape la première tige d'un bras, et s'y balance avec tout le mobile. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return;
  const w = v.map((x) => 0.55 + x / 100), l = w[0] * 1.9, d = w[1] + w[2] + w[3], bout = 8 - grille(borne((d - l) / (l + d), -1, 1) * 5) - 0.7 * Math.sin(((pas(t) - 4.4) / 16) * TOUR);
  const x = mel(35, 28, borne(vie * 2 - 1)), y = 5 + (bout - 5) * ((40 - x) / 24) ** 2;
  mini(T, x, y - 27 * (1 - borne(vie * 1.8)) ** 2, { pose: 'pend', c: -1, r: 3.6, temps: pas(t) / 8, du: Math.sin(pas(t) / 16 * TOUR) * 0.3 });
}
