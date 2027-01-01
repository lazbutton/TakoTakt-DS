// RESONATOR : une cloche, de tout près. Chaque note la balance et la fait sonner. Sa forme dit ce qui résonne, sa taille
// la note (les graves sont grosses), et le son qui s'en va dure ce que dure la résonance.
import { arc, borne, grille, mel, TOUR } from './toile.js';
import { finADroite, finAuCentre, grisMot, grisNombre, largeurPetit, petit, petitAuCentre } from './lettres.js';
import { nomDeNote, note, pas, secondes } from './musique.js';
import { regard, souple, tete } from './poulpe.js';

const TYPES = ['STRING', 'TUBE', 'BAR', 'MEMBRANE'];
export const FICHE = {
  titre: 'EFFECT · RESONATOR', figure: 'une cloche',
  molettes: [
    { nom: 'TYPE', choix: TYPES, app: 'ce qui résonne', clic: 'revient à STRING' },
    { nom: 'NOTE', de: 24, a: 96, app: 'la note du résonateur (60 : C3)', clic: 'la tonique du morceau' },
    { nom: 'DECAY', de: 10, a: 20000, app: 'la durée de la résonance, en ms (exponentielle)', clic: 'revient à 1 s' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'l’allume, l’éteint' },
  ],
  donnees: [{ cle: 'piste', quoi: 'le nom de la piste choisie', quand: 'quand elle change' }, { cle: 't', quoi: 'les notes de la piste (chacune balance la cloche)', quand: 'message note_jouee' }],
  repos: { v: [0, 54, 2400, 75], piste: 'CHORDS', t: secondes(8.2) },
  tourne: { actif: 1, v: [0, 33, 2400, 75] },
  boucle: 32,
};
// le profil d'une demi-cloche, de l'anse au bord : [largeur, hauteur], pour une cloche de 1 de haut
const PROFILS = [
  [[0, 0], [0.24, 0.02], [0.36, 0.14], [0.4, 0.36], [0.46, 0.6], [0.58, 0.82], [0.76, 1]],
  [[0, 0], [0.26, 0], [0.34, 0.08], [0.34, 0.5], [0.34, 1]],
  [[0, 0], [0.34, 0], [0.46, 0.33], [0.58, 0.67], [0.7, 1]],
  [[0, 0], [0.3, 0.04], [0.54, 0.18], [0.71, 0.44], [0.78, 0.74], [0.78, 1]],
];
/** Une ligne douce qui passe par tous ses points. */
function doux(P, n = 8) { const q = []; for (let i = 0; i + 1 < P.length; i++) { const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let j = 0; j < n; j++) { const u = j / n; q.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))); } } q.push(P[P.length - 1]); return q; }

export function dessiner(T, { v, actif, piste }, t) {
  const libre = actif < 0, f = Math.round(v[0]), q = note(piste, t), long = borne(Math.log(v[2] / 10) / Math.log(2000)), mix = mel(0.4, 1, v[3] / 100);
  const n = (libre || actif < 2 || actif === 3 ? 15 : 7) * mix, h = mel(40, 19, (v[1] - 24) / 72), bat = Math.sin((pas(t) / 8) * TOUR) * 0.16, O = [36, 40 - h - 3];
  const c = Math.cos(bat), s = Math.sin(bat), P = (x, y) => [O[0] + x * c - y * s, O[1] + x * s + y * c];
  // les ondes, vers la droite : autant que dure la résonance
  const m = long * 7, r0 = PROFILS[f][PROFILS[f].length - 1][0] * h + 12;
  for (let i = 0; i < Math.ceil(m); i++) { const r = r0 + i * 9, e = borne(m - i), g = (libre ? 9 : actif === 2 ? 14 : 4) * mix * e * mel(1, 0.45, i / 7) * (0.7 + 0.8 * q.f * Math.exp(-((q.age * 1.5 - i) ** 2))); if (g > 2) { const z = Math.min(11, 6 + i * 1.5); T.trait(arc(36 + r - 5, 34, 5, z, 0.09, 0.41), Math.min(15, g)); }; }
  // la cloche : le battant est resté en arrière
  const D = doux(PROFILS[f].map(([a, b]) => [a * h, b * h]), T.hd ? 24 : 8), G = D.map(([a, b]) => P(-a, b)), R = D.map(([a, b]) => P(a, b)), w = PROFILS[f][PROFILS[f].length - 1][0] * h, bord = arc(0, 0, w, Math.max(1.5, w * 0.16)).map(([a, b]) => P(a, h + b));
  T.trait([P(0, 0), P(0, -60)], n * 0.6);
  const bx = Math.sin(((pas(t) - 1.3) / 8) * TOUR) * -w * 0.55; T.rond(...P(bx, h + 2), Math.max(2, Math.round(h * 0.09)), n);
  T.trait(G, n); T.trait(R, n); T.trait(bord, n * 0.8);
  if (h > 22) { const i = Math.round(D.length * 0.72), [a, b] = D[i]; T.trait(arc(0, 0, a, a * 0.16, 0.25, 0.75).map(([x, y]) => P(x, b + y)), n * 0.45); }
  // les textes
  const ms = v[2], d = ms < 1000 ? [String(Math.round(ms)), ''] : [ms < 9950 ? (ms / 1000).toFixed(1) : String(Math.round(ms / 1000)), 'S'];
  petitAuCentre(T, 80, 1, 'DECAY', grisMot(actif, 2)); { const x = d[1] ? 78 : 80, l = finAuCentre(T, x, 8, d[0], 3, grisNombre(actif, 2)); if (d[1]) petit(T, x + Math.ceil(l / 2) + 2, 16, d[1], grisNombre(actif, 2) * 0.6); }
  petitAuCentre(T, 112, 1, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 8, String(Math.round(v[3])), 3, grisNombre(actif, 3));
  petitAuCentre(T, 16, 48, 'TYPE', grisMot(actif, 0)); petit(T, Math.max(0, grille(16 - largeurPetit(TYPES[f]) / 2)), 57, TYPES[f], grisNombre(actif, 0));
  petitAuCentre(T, 50, 48, 'NOTE', grisMot(actif, 1)); finAuCentre(T, 50, 55, nomDeNote(Math.round(v[1])), 2, grisNombre(actif, 1));
  finADroite(T, 126, 55, 'RESONATOR', 2, libre ? 15 : 7);
}

/** La pieuvre cachée : la tête en bas, elle sort de la cloche, pendue au battant, et se balance avec lui. */
export function cachette(T, { v }, t, vie) {
  if (vie <= 0) return; const h = mel(40, 19, (v[1] - 24) / 72), f = Math.round(v[0]), w = PROFILS[f][PROFILS[f].length - 1][0] * h, a = Math.sin((pas(t) / 8) * TOUR) * 0.16, bx = Math.sin(((pas(t) - 1.3) / 8) * TOUR) * -w * 0.55, c = Math.cos(a), s = Math.sin(a), P = (x, y) => [36 + x * c - y * s, 37 - h + x * s + y * c];
  const [x, y] = P(bx, h - 1.5 - 9 * (1 - vie)), C = { x, y, r: 3.5, rot: 0.5 + 0.5 * a / TOUR + 0.02 * Math.sin(((pas(t) - 2) / 8) * TOUR) }, H = tete(C), F = P(0, h - 1);
  T.fenetre(0, grille(F[1]) - (T.hd ? 5 : 2), 64, 46); T.cacher(H); T.trait([...souple([[x + 4.5, y - 3], [x + 3, y - 0.5], H[0]]), ...H, ...souple([H[H.length - 1], [x - 3, y - 0.5], [x - 4.5, y - 3]])], 15); regard(T, C, 'ouverts'); T.fenetre();
}
