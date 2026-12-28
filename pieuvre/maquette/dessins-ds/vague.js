// Fabriqué par adapter.mjs à partir de dessins/vague.js : ne pas modifier à la main.
// LES PAS : la surface de l'eau, seize pas de large et huit fûts de profondeur, le kick devant. Un coup est un rond : sa
// force en fait la taille, ses roulements le partagent en bulles. Une vague passe de gauche à droite, soulève tout et fait
// sonner les ronds. Un fil descend du ciel sur la case choisie. Tout y est posé au point près : on écrit ici.
import { arc, grille, mel } from '../dessins/toile.js';
import { finAuCentre, grisMot, grisNombre, petitAuCentre } from '../dessins/lettres.js';
import { FUTS, pas, RYTHME, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

export const FICHE = {
  titre: 'DRUMS · STEPS', figure: 'une vague sur l’eau',
  molettes: [
    { nom: 'STEP', de: 1, a: 16, app: 'le pas choisi ; plus loin, la mesure d’après', clic: 'pose le coup, ou le retire' },
    { nom: 'DRUM', choix: FUTS, app: 'futs.choisi', clic: 'le faire sonner' },
    { nom: 'VELOCITY', de: 1, a: 127, app: 'la force du coup choisi', clic: 'revient à 100' },
    { nom: 'ROLLS', de: 1, a: 4, app: 'les coups de cette frappe', clic: 'revient à 1' },
  ],
  donnees: [
    { cle: 'motif', quoi: 'la mesure montrée : huit fûts, seize pas, une force de 1 à 9 ou un point', quand: 'quand le motif change, ou la mesure montrée' },
    { cle: 'rolls', quoi: 'les frappes de plus d’un coup : { « fût-pas » : 2 à 4 }', quand: 'avec le motif' },
    { cle: 'mesure', quoi: 'la mesure montrée, et combien le motif en a (4 au plus)', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position du morceau : où est la vague', quand: 'message position' },
  ],
  repos: { v: [13, 1, 110, 2], motif: RYTHME, rolls: { '5-15': 3, '6-11': 2 }, mesure: [0, 2], t: secondes(8) },
  tourne: { actif: 2, v: [13, 1, 40, 2], t: secondes(8) },
  boucle: 16,
};
let ECART = 5, BAS = 61; const X = (s) => 4 + 8 * s, Y = (f) => BAS - ECART * f; // une case : huit points sur cinq

/** En haute définition : un vrai rond couché sur l'eau, ou autant de bulles que de roulements, côte à côte. */
function bulles(T, x, y, r, h, rolls, n) { const l = r / rolls; for (let i = 0; i < rolls; i++) { const P = arc(x - r + l * (2 * i + 1), y, l, h); T.cacher(P); T.trait(P, n); } }
/** Un coup, vu de loin : un rond de trois points de haut, de trois à sept de large ; ses roulements, autant de bulles à la file. */
const CLOISONS = [[], [], [0], [-1, 1], [-2, 0, 2]];
function rond(T, x, y, q, rolls, n) {
  if (T.hd) { const r = rolls > 3 ? 4 : rolls > 1 ? 3 : 1 + q * 2; bulles(T, x, y, r + 0.2, 1.45, rolls, n); return; }
  const r = rolls > 3 ? 4 : rolls > 1 ? 3 : 1 + Math.round(q * 2);
  T.cacher([[x - r, y - 1], [x + r, y - 1], [x + r, y + 1], [x - r, y + 1]]);
  for (let i = 1 - r; i < r; i++) { T.pt(x + i, y - 1, n); T.pt(x + i, y + 1, n); }
  for (const i of [-r, r, ...CLOISONS[rolls]]) T.pt(x + i, y, n);
}
/** Le même, choisi : cinq points de haut s'il est fort, jusqu'à neuf de large. */
function choix(T, x, y, q, rolls, n) {
  if (T.hd) { bulles(T, x, y, rolls > 2 ? 4.4 : rolls > 1 ? 3.4 + q : 2 + q * 2.4, q < 0.4 ? 1.5 : 2.4, rolls, n); return; }
  if (q < 0.4) { rond(T, x, y, q, rolls, n); return; }
  const r = rolls > 2 ? 4 : rolls > 1 ? 3 + Math.round(q) : 2 + Math.round(q * 2);
  T.cacher([[x - r, y], [x - r + 2, y - 2], [x + r - 2, y - 2], [x + r, y], [x + r - 2, y + 2], [x - r + 2, y + 2]]);
  for (const s of [-1, 1]) { T.pt(x + s * r, y, n); for (const u of [-1, 1]) T.pt(x + s * (r - 1), y + u, n); for (let i = 2 - r; i <= r - 2; i++) T.pt(x + i, y + 2 * s, n); }
  for (const i of CLOISONS[rolls]) for (const j of [-1, 0, 1]) T.pt(x + i, y + j, n * 0.7);
}

export function dessiner(T, { v, actif, motif, rolls, mesure, noms = FUTS }, t) {
  const NF = motif.length; ECART = NF <= 3 ? 12 : 5; BAS = NF <= 3 ? 58 : 61;
  const libre = actif < 0, [pasChoisi, choisi, force, coups] = v, col = pasChoisi - 1, ici = X(pas(t) % 16);
  // la vague : une bosse, la même pour les huit fûts ; en fin de mesure elle rentre par la gauche
  const bosse = (x) => { let d = Math.abs(x - ici); d = Math.min(d, 128 - d); return 4.4 * Math.exp(-((d / 5.5) ** 2)); };
  const la = (f, s) => motif[f][s] !== '.';

  // le fil, du ciel à la case choisie
  T.trait([[X(col), 19], [X(col), grille(Y(choisi) - bosse(X(col))) - 4]], libre || actif < 2 ? 8 : 4);
  for (let f = NF - 1; f >= 0; f--) {
    const y = Y(f), mien = f === choisi, fond = mien ? (libre || actif === 1 ? 9 : 6) : libre ? 4 : 3, P = Array.from({ length: 128 }, (_, x) => [x, y - bosse(x)]);
    T.trait(P, (_, x) => mel(fond, Math.max(fond, 11), bosse(x) / 4.4) * (T.hd ? 1 : 1 + 0.9 * Math.abs(bosse(x) - Math.round(bosse(x)))));
    for (let s = 0; s < 16; s++) {
      const x = X(s), h = grille(y - bosse(x));
      if (!la(f, s)) { if (s % 4 === 0) T.pt(x, h, fond + 4); continue; }
      const moi = mien && s === col, q = moi ? force / 127 : +motif[f][s] / 9, n = moi ? coups : rolls[`${f}-${s}`] ?? 1, b = bosse(x) / 4.4;
      if (!moi) rond(T, x, h, q, n, mel(mel(5, 10, q), 15, b) * (libre ? 1 : 0.7));
    }
  }
  // la case choisie : son rond, en plus grand ; vide, deux crochets l'attendent
  const cy = grille(Y(choisi) - bosse(X(col))), pose = la(choisi, col);
  if (pose) choix(T, X(col), cy, force / 127, coups, 15);
  else for (const c of [-1, 1]) { const x = Math.min(127, X(col) + c * 4); T.trait([[x - c, cy - 2], [x, cy - 2], [x, cy + 2], [x - c, cy + 2]], libre || actif < 2 ? 15 : 9); }

  const mots = [String(pasChoisi), noms[choisi], String(force), String(coups)];
  FICHE.molettes.forEach(({ nom }, i) => { petitAuCentre(T, 16 + i * 32, 1, nom, grisMot(actif, i)); finAuCentre(T, 16 + i * 32, 7, mots[i], 2, i > 1 && !pose ? Math.min(6, grisNombre(actif, i)) : grisNombre(actif, i)); });
  if (mesure[1] > 1) for (let k = 0; k < mesure[1]; k++) T.pt(18 - 2 * mesure[1] + k * 4, 18, k === mesure[0] ? 15 : 6);
}

/** La pieuvre cachée : elle sort de la vague et la surfe, d'un bout à l'autre de la mesure. */
export function cachette(T, _, t, vie) {
  if (!vie) return;
  const x = X(pas(t) % 16), y = grille(Y(1) - 4.4) - 2, b = grille((1 - vie) * 18), e = Math.sin((pas(t) * Math.PI) / 2);
  T.fenetre(0, 0, 127, y + 1); if (vie > 0.5 && !T.hd) T.cacher([[x - 8, y - 6], [x + 8, y - 6], [x + 10, y + 1], [x - 10, y + 1]]);
  mini(T, x, y - 2 + b, { r: 3.8, rot: 0.02 + 0.03 * e, du: 0.8, temps: 0 }); T.trait([[x - 10, y + b], [x + 6, y + b], [x + 10, y - 2 + b]], 15); T.fenetre();
}
