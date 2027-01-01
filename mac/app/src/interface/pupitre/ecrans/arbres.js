// EQ : quatre arbres, un par bande, du plus large (les graves) au plus fin (les aigus). Au-dessus de zéro, il pousse ;
// en dessous, ce sont ses racines qui descendent, et il ne reste qu'une pousse dehors. À zéro partout : quatre pousses.
// Chacun plie sous le vent de sa bande : plus elle sonne, plus il penche.
import { bezier, borne, cadre, lisse, mel, TOUR } from './toile.js';
import { finAuCentre, grisMot, grisNombre, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { niveau, pas, secondes } from '../morceau';

const bande = (nom, n) => ({ nom, de: -12, a: 12, app: `egaliseur.bande${n}_gain, en dB`, clic: 'revient à 0' });
import { regard, souple, tete } from './poulpe.js';
export const FICHE = {
  titre: 'EFFECT · EQ', figure: 'quatre arbres et leurs racines',
  molettes: [bande('LOW', 1), bande('LO MID', 2), bande('HI MID', 3), bande('HIGH', 4)],
  donnees: [
    { cle: 'v', quoi: 'le gain des quatre bandes, en dB', quand: 'quand il change' },
    { cle: 'bandes', quoi: 'le niveau du son dans chacune des quatre bandes, de 0 à 1', quand: '25 fois par seconde' },
    { cle: 't', quoi: 'la position du morceau (le vent)', quand: 'message position' },
  ],
  repos: { v: [9, -7, 4, 11], t: secondes(8.7) },
  tourne: { actif: 1, v: [9, -11, 4, 11], t: secondes(8.7) },
  boucle: 32,
};
const SOL = 30, LARGE = [11, 8, 6, 5];

/** L'arbre : `h` sa hauteur, `r` la demi-largeur de sa tête, `d` ce dont le vent pousse sa cime. */
function arbre(T, x, h, r, d, n) {
  const l = r * mel(0.45, 1, h / 26), tronc = Math.min(6, h * 0.3), bas = SOL - tronc, cime = SOL - h, X = (y) => x + d * ((SOL - y) / h) ** 2, tete = [];
  for (let i = 0; i <= 60; i++) { // un œuf, plus large vers le bas
    const a = (i / 60) * TOUR, y = mel(cime, bas, (1 - Math.cos(a)) / 2), u = (y - cime) / (bas - cime);
    tete.push([X(y) + Math.sin(a) * l * mel(0.8, 1.08, u), y]);
  }
  T.trait(tete, n);
  const haut = cime + (bas - cime) * 0.32; // le tronc monte dans la tête, et s'y partage
  T.trait((T.hd ? Array.from({ length: 13 }, (_, i) => mel(SOL, haut, i / 12)) : [SOL, bas, (bas + haut) / 2, haut]).map((y) => [X(y), y]), n);
  if (h > 14) for (const [u, c] of [[0.35, -1], [0.62, 1]]) { const y = mel(bas, haut, u), k = l * 0.5; T.trait([[X(y), y], [X(y - k) + c * k, y - k]], n * 0.6); }
}
/** La pousse : une tige, deux feuilles. */
function pousse(T, x, d, n) {
  const y = SOL - 5, X = x + d * 0.3; T.trait([[x, SOL], [X, y]], n);
  for (const c of [-1, 1]) T.trait([...bezier([X, y], [X + c, y - 3], [X + c * 3, y - 4], [X + c * 5, y - 3]), ...bezier([X + c * 5, y - 3], [X + c * 4, y], [X + c * 2, y], [X, y])], n);
}
/** Les racines : un pivot, et des bras qui s'en écartent, de plus en plus bas. */
function racines(T, x, h, r, n) {
  const l = r * mel(0.4, 1, h / 15), clair = (u) => mel(n, n * 0.45, u);
  T.trait(T.hd ? bezier([x, SOL], [x, SOL + h * 0.4], [x - 0.4, SOL + h * 0.7], [x + 1, SOL + h]) : [[x, SOL], [x, SOL + h * 0.5], [x + 1, SOL + h]], clair);
  for (const [de, vers, c, k] of [[0, 0.42, -1, 1.05], [0, 0.42, 1, 1.05], [0.25, 0.78, -1, 0.72], [0.3, 0.86, 1, 0.66]]) {
    if (h * (vers - de) < 1.5) continue;
    const a = SOL + h * de, b = SOL + h * vers, X = x + c * l * k;
    T.trait(bezier([x, a], [x + c * l * 0.3 * k, a + (b - a) * 0.6], [X - c * l * 0.25 * k, a + (b - a) * 0.4], [X, b]), clair);
  }
}

/** Pour Multi, qui prend ces arbres : `mot`, celui de l'écriteau ; `nombres`, ce qui s'écrit sous un arbre qui n'est pas une bande. */
export function dessiner(T, { v, actif, bandes, mot = 'EQ', nombres }, t) {
  const p = pas(t), sons = bandes ?? [Math.max(niveau(4, t), niveau(1, t) * 0.7), niveau(1, t), niveau(3, t), niveau(2, t)];
  T.trait([[0, SOL], [127, SOL]], actif < 0 ? 6 : 3);
  v.forEach((db, i) => {
    const x = 16 + i * 32, n = actif < 0 || actif === i ? 15 : 5, vent = Math.sin((p / 8 - i * 0.13) * TOUR) * mel(0.7, 4, borne(sons[i])) * [1.2, 1, 0.9, 1][i];
    if (db > 0) arbre(T, x, mel(7, 26, db / 12), LARGE[i], vent * db / 12, n); else pousse(T, x, vent, db < 0 ? n * 0.6 : n);
    if (db < 0) racines(T, x, mel(3, 15, -db / 12), LARGE[i] + 1, n);
    petitAuCentre(T, x, 48, FICHE.molettes[i].nom, grisMot(actif, i));
    finAuCentre(T, x, 55, String(nombres?.[i] ?? (db > 0 ? '+' : '') + Math.round(db)), 2, grisNombre(actif, i));
  });
  // l'écriteau, planté au milieu
  const n = actif < 0 ? 7 : 3, l = largeurPetit(mot), g = Math.round(64 - l / 2); T.trait(cadre(g - 3, 13, l + 6, 9), n); petit(T, g, 15, mot, actif < 0 ? 15 : 6); T.trait([[64, 22], [64, SOL]], n);
}

/** Elle, pendue à deux bras par (x, y) ; `e` : l'écart de ses mains ; `w`, de −1 à 1 : elle se balance. */
function pendue(T, x, y, r, e, w, humeur) {
  const k = r / 3.6, C = { x: x + 2.2 * w, y: y + 13.5 * k, r, rot: -0.02 * w }, un = (c) => souple([[C.x + c * k, C.y], [C.x + (c * 1.6 - w * 0.8) * k, C.y + 3.4 * k], [C.x + c * 3.4 * k, C.y + 1.6 * k], [C.x + c * 6 * k, C.y - 1.5 * k], [mel(C.x, x, 0.4) + c * 6.5 * k, C.y - 7 * k], [x + c * e, y]], T.hd ? 14 : 5), h = tete(C);
  T.cacher(h.map(([a, b]) => [a, Math.max(b, T.y0)])); T.trait([...un(-1).reverse(), ...h, ...un(1)], 15); regard(T, C, humeur);
}
/** La pieuvre cachée : l'écriteau a une racine, c'est elle. Elle se laisse descendre sous terre, pendue par les bras, et se balance. */
export function cachette(T, etat, t, vie) {
  if (vie <= 0) return;
  T.fenetre(0, SOL + (T.hd ? 0.6 : 1)); pendue(T, 64, SOL - 17 * (1 - lisse(vie)), 3.1, 5, Math.sin((pas(t) / 8) * TOUR), pas(t) % 16 > 14.8 ? 'clos' : 'ouverts'); T.fenetre();
}
