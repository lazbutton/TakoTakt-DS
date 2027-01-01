// FOLD : une feuille qu'on plie, un pli de plus par étage : le triangle, sa moitié, le carré, la base, le cou et la
// queue, et au sixième la grue. Le gain ferme le pli en cours (pour la grue, il ouvre ses ailes), la symétrie élargit un
// côté aux dépens de l'autre, la part éclaire le papier. Le pli bat au kick : à six, la grue vole.
import { borne, lisse, mel } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petitAuCentre } from './lettres.js';
import { frappe, pas, secondes } from './musique.js';
import { regard, souple, tete } from './poulpe.js';
export const FICHE = {
  titre: 'EFFECT · FOLD', figure: 'un origami',
  molettes: [
    { nom: 'GAIN', de: 0, a: 36, app: 'pli.gain, en dB', clic: 'revient à +6' },
    { nom: 'STAGES', de: 1, a: 6, app: 'pli.etages', clic: 'revient à 2' },
    { nom: 'SYMMETRY', de: -100, a: 100, app: 'pli.symetrie', clic: 'revient à 0' },
    { nom: 'MIX', de: 0, a: 100, app: 'pli.melange', clic: 'éteint l’effet, le rallume' },
  ],
  donnees: [
    { cle: 'v', quoi: 'les quatre réglages de l’effet', quand: 'quand l’un change' },
    { cle: 'force', quoi: 'le niveau de la piste, de 0 à 1 (le pli bat)', quand: '25 fois par seconde' },
  ],
  repos: { v: [24, 6, 0, 90], t: secondes(8.2) },
  tourne: { actif: 1, v: [24, 4, 0, 90], t: secondes(8.2) },
  boucle: 16,
};
const C = [94, 19];
/** Les six pliages, à `g` du pli (0 ouvert, 1 fermé), autour de (0, 0) : [les bords], [les plis]. Un bord est une suite de points. */
const PLIS = [
  (g) => { const a = g * Math.PI, A = [Math.sin(a) * 5, -19 * Math.cos(a) * mel(1, 0.8, g)]; return [[[[-19, 0], A, [19, 0]], [[-19, 0], [0, 19], [19, 0]]], [[[-19, 0], [19, 0]]]]; },
  (g) => { const a = g * Math.PI, A = [22 * Math.cos(a) * mel(1, 0.8, g), 11 - 9 * Math.sin(a)]; return [[[[0, -13], [-22, 11], [0, 11]], [[0, 11], A, [0, -13]]], [[[0, -13], [0, 11]]]]; },
  (g) => [[[[0, -18], [18, 0], [0, 18], [-18, 0], [0, -18]], [[-18, 0], [0, mel(-11, 13, g)], [18, 0]]], [[[0, -18], [0, mel(-11, 13, g)]]]],
  (g) => { const x = mel(17, 7, g), y = mel(0, -6, g); return [[[[0, -19], [x, y], [0, 19], [-x, y], [0, -19]]], [[[-x, y], [0, mel(4, -1, g)], [x, y]], [[0, mel(4, -1, g)], [0, 19]]]]; },
  (g) => { const a = mel(0.12, 2.3, g), b = [Math.sin(a) * 24, 9 + Math.cos(a) * 24 * mel(0.36, 1, g)]; return [[[[-7, 5], [0, -18], [7, 5]], [[-7, 5], [-b[0], b[1]], [0, 13], [b[0], b[1]], [7, 5]]], [[[-7, 5], [0, 13], [7, 5]], [[0, -18], [0, 13]]]]; },
];
/** La grue : le cou et sa tête pliée, la queue, le corps, deux ailes. `g` les ouvre. Rend aussi l'aile de devant, qui cache l'autre. */
function grue(g, hd) {
  const l = mel(1, 14, g), h = mel(-19, -15, g);
  return { fond: [[[-7, 5], [-22, -8], [-28, -3], hd ? [-20.6, -6.2] : [-23, -5]], [[-22, -8], [0, 16], [25, -10], [8, 5]], [[-7, 5], [-l - 3, h], [7, 5]]], aile: [[-7, 5], [l, h + 1], [8, 5], [-7, 5]], plis: [[[0, 5], [l, h + 1]], [[0, 5], [0, 16]]] };
}

export function dessiner(T, { v, actif, force }, t) {
  const [gain, etages, sym, mix] = v, repos = actif < 0, c = frappe(0, t), f = force ?? c.force * Math.exp(-c.age * 0.7);
  const s = sym / 100, g = borne(gain / 36), n = Math.round(etages), G = borne(n === 6 ? g * (1 - 0.6 * f) : g - 0.12 * f), papier = mel(4, 15, mix / 100);
  const pose = ([x, y]) => [C[0] + x * (1 + (x > 0 ? 0.5 : -0.5) * s), C[1] + y];
  const tracer = (lignes, k) => { for (const q of lignes) T.trait(q.map(pose), papier * k); };
  if (n === 6) { const { fond, aile, plis } = grue(G, T.hd); tracer(fond, 1); T.cacher(aile.map(pose)); tracer(plis, 0.45); tracer([aile], 1); }
  else { const [bords, plis] = PLIS[n - 1](G); tracer(plis, 0.45); tracer(bords, 1); }

  fin(T, 1, 1, 'FOLD', 4, repos ? 15 : 6);
  petitAuCentre(T, 16, 25, 'GAIN', grisMot(actif, 0)); finAuCentre(T, 16, 32, (gain > 0 ? '+' : '') + Math.round(gain), 2, grisNombre(actif, 0));
  petitAuCentre(T, 48, 33, 'STAGES', grisMot(actif, 1)); finAuCentre(T, 48, 40, String(n), 2, grisNombre(actif, 1));
  petitAuCentre(T, 80, 41, 'SYMMETRY', grisMot(actif, 2)); finAuCentre(T, 80, 48, (sym > 0 ? '+' : '') + Math.round(sym), 2, grisNombre(actif, 2));
  petitAuCentre(T, 112, 48, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 55, String(Math.round(mix)), 2, grisNombre(actif, 3));
}

/** Elle, pendue à deux bras par (x, y) ; `e` : l'écart de ses mains ; `w`, de −1 à 1 : elle se balance. */
function pendue(T, x, y, r, e, w, humeur) {
  const k = r / 3.6, C = { x: x + 2.2 * w, y: y + 13.5 * k, r, rot: -0.02 * w }, un = (c) => souple([[C.x + c * k, C.y], [C.x + (c * 1.6 - w * 0.8) * k, C.y + 3.4 * k], [C.x + c * 3.4 * k, C.y + 1.6 * k], [C.x + c * 6 * k, C.y - 1.5 * k], [mel(C.x, x, 0.4) + c * 6.5 * k, C.y - 7 * k], [x + c * e, y]], T.hd ? 14 : 5), h = tete(C);
  T.cacher(h.map(([a, b]) => [a, Math.max(b, T.y0)])); T.trait([...un(-1).reverse(), ...h, ...un(1)], 15); regard(T, C, humeur);
}
/** La pieuvre cachée : elle se pend à la queue de la grue ; c'est en tirant dessus qu'on lui fait battre des ailes. Aux autres étages, à la pointe la plus à droite. */
export function cachette(T, { v, force }, t, vie) {
  if (vie <= 0) return;
  const c = frappe(0, t), f = force ?? c.force * Math.exp(-c.age * 0.7), g = borne(v[0] / 36), n = Math.round(v[1]), G = borne(n === 6 ? g * (1 - 0.6 * f) : g - 0.12 * f), lignes = n === 6 ? grue(G).fond : PLIS[n - 1](G)[0];
  const pts = lignes.flat().map(([x, y]) => [C[0] + x * (1 + (x > 0 ? 0.5 : -0.5) * v[2] / 100), C[1] + y]).filter(([, y]) => y <= 20), [x, y] = pts.reduce((a, b) => (b[0] > a[0] + 0.01 ? b : a)), X = Math.min(T.hd ? 120 : 117, x);
  T.fenetre(0, Math.max(0, Math.round(y))); pendue(T, X, y - 22 * (1 - lisse(vie)) + 1.5 * f, 3.5, 0.6, Math.sin((pas(t) / 8) * 2 * Math.PI)); T.fenetre();
}
