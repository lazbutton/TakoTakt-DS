// Fabriqué par adapter.mjs à partir de dessins/plume.js : ne pas modifier à la main.
// ÉCRIRE UN NOM : une plume et son encrier. Douze places ; la pointe est à celle qu'on écrit, et la suit. Rien n'est
// légendé, tout se lit tel quel : la place, la lettre entre ses voisines, la casse écrite avec des lettres, et ce qu'on
// nomme. La plume se balance au tempo.
import { arc, bezier, cadre, grille, TOUR } from '../dessins/toile.js';
import { finAuCentre, petit, petitAuCentre } from '../dessins/lettres.js';
import { pas, secondes } from '../dessins/musique.js';
import { mini } from '../dessins/poulpe.js';

const SIGNES = [' ', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'], QUOI = ['SONG', 'SCENE', 'TRACK', 'SOUND'], PLACES = 12;
export const FICHE = {
  titre: 'SONG · NAME', figure: 'une plume et son encrier',
  molettes: [
    { nom: 'PLACE', de: 1, a: PLACES, app: 'la lettre qu’on écrit', clic: 'garde le nom' },
    { nom: 'LETTER', choix: SIGNES, app: 'nom[place] : espace, A à Z, 0 à 9', clic: 'passe à la place suivante' },
    { nom: 'CASE', choix: ['AB', 'ab'], app: 'majuscule, minuscule', clic: 'tout le nom d’un coup' },
    { nom: 'WHAT', choix: QUOI, app: 'ce qu’on nomme : le morceau, la scène, la piste, le son', clic: 'reprend le nom d’avant' },
  ],
  donnees: [{ cle: 'nom', quoi: 'le nom, douze signes au plus', quand: 'à chaque lettre' }, { cle: 't', quoi: 'la position, pour le balancement', quand: 'message position' }],
  repos: { v: [5, 16, 1, 0], nom: 'Octopus 2', t: secondes(1) },
  tourne: { actif: 1, v: [5, 19, 1, 0], t: secondes(5) },
  boucle: 16,
};

/** Les minuscules, au trait, dans la case des majuscules de rayon 3 (13 de haut) ; la largeur, puis les lignes. */
const O = arc(3, 9, 3), V = (x, a, b) => [[x, a], [x, b]], ARCHE = [[0, 9], ...arc(3, 9, 3, 3, -0.25, 0.25), [6, 12]], Q = Math.asin(1 / 3) / TOUR;
const MINUSCULES = {
  a: [7, O, V(6, 6, 12)], b: [7, V(0, 0, 12), O], c: [7, arc(3, 9, 3, 3, 0.25 - Q, -0.75 + Q)], d: [7, O, V(6, 0, 12)], e: [7, [[0, 9], [6, 9], ...arc(3, 9, 3, 3, 0.25, -0.75 + Q)]],
  f: [6, [[5, 0], [4, 0], [2, 2], [2, 12]], [[0, 6], [4, 6]]], g: [7, O, [[6, 6], [6, 14], [4, 16], [1, 16]]], h: [7, V(0, 0, 12), ARCHE], i: [1, V(0, 6, 12), [[0, 3]]], j: [4, [[3, 6], [3, 14], [1, 16], [0, 16]], [[3, 3]]],
  k: [6, V(0, 0, 12), [[5, 6], [0, 10]], [[2, 9], [5, 12]]], l: [3, [[0, 0], [0, 10], [2, 12]]], m: [9, V(0, 6, 12), [[0, 8], ...arc(2, 8, 2, 2, -0.25, 0.25), [4, 12]], [[4, 8], ...arc(6, 8, 2, 2, -0.25, 0.25), [8, 12]]], n: [7, V(0, 6, 12), ARCHE], o: [7, O],
  p: [7, V(0, 6, 16), O], q: [7, O, V(6, 6, 16)], r: [6, V(0, 6, 12), arc(3, 9, 3, 3, -0.25, 0.1)], s: [6, [[5, 7], [4, 6], [1, 6], [0, 7], [0, 8], [1, 9], [4, 9], [5, 10], [5, 11], [4, 12], [1, 12], [0, 11]]], t: [6, [[2, 2], [2, 10], [4, 12], [5, 12]], [[0, 6], [4, 6]]],
  u: [7, [[0, 6], ...arc(3, 9, 3, 3, -0.25, -0.75), [6, 6]], V(6, 6, 12)], v: [7, [[0, 6], [3, 12], [6, 6]]], w: [9, [[0, 6], [2, 12], [4, 7], [6, 12], [8, 6]]], x: [7, [[0, 6], [6, 12]], [[6, 6], [0, 12]]], y: [7, [[0, 6], [3, 12]], [[6, 6], [1, 16]]], z: [7, [[0, 6], [6, 6], [0, 12], [6, 12]]],
};
/** En haute définition, les crochets et les panses sont de vraies courbes. */
const FINES = {
  f: [6, [...bezier([5, 0.4], [3.2, -0.5], [2, 0.6], [2, 3]), [2, 12]], [[0, 6], [4, 6]]], g: [7, O, [[6, 6], [6, 13], ...bezier([6, 13], [6, 16.6], [2.4, 16.9], [0.6, 15.2])]], j: [4, [[3, 6], [3, 13.4], ...bezier([3, 13.4], [3, 15.6], [1.6, 16.2], [0, 15.8])], [[3, 3]]],
  l: [3, [[0, 0], [0, 10], ...bezier([0, 10], [0, 11.5], [0.7, 12], [2, 12])]], s: [6, [...bezier([4.8, 7.4], [4.2, 5.5], [0.5, 5.5], [0.5, 7.6]), ...bezier([0.5, 7.6], [0.5, 9.4], [5, 8.6], [5, 10.4]), ...bezier([5, 10.4], [5, 12.5], [0.8, 12.6], [0.2, 10.7])]],
  t: [6, [[2, 2], [2, 9.6], ...bezier([2, 9.6], [2, 11.6], [3, 12.3], [5, 11.8])], [[0, 6], [4, 6]]], y: [7, [[0, 6], [3, 12]], [[6, 6], [3, 13], ...bezier([3, 13], [2.2, 15.2], [1.4, 16.2], [0, 15.8])]],
};
export function lettre(T, x, y, c, n) {
  if (c === ' ') return; const m = (T.hd && FINES[c]) || MINUSCULES[c]; if (!m) { finAuCentre(T, x, y, c, 3, n); if (c === '0' && !T.sansTexte) T.trait([[x, y + 5], [x, y + 7]], n); return; } // le zéro porte un trait : ce n'est pas un O
  const [l, ...lignes] = m, x0 = x - ((l - 1) >> 1); T.textes.push({ x: x0, y, l, h: 13, s: c }); if (T.sansTexte) return;
  for (const q of lignes) T.trait(q.map(([a, b]) => [a + x0, b + y]), n);
}

export function dessiner(T, { v, actif, nom }, t) {
  const [place, rang, casse, quoi] = v, libre = actif < 0, g = (i) => (libre || actif === i ? 15 : 6), LIGNE = 37;
  const signe = casse ? SIGNES[rang].toLowerCase() : SIGNES[rang], xDe = (i) => 9 + i * 10, ecrit = [...nom.padEnd(PLACES).slice(0, PLACES)].map((c, i) => (i === place - 1 ? signe : c));
  // le nom, et la ligne où il s'écrit
  ecrit.forEach((c, i) => { const la = i === place - 1; lettre(T, xDe(i), LIGNE, c, la ? 15 : libre || actif === 3 ? 10 : 6); if (la) T.trait([[xDe(i) - 4, 55], [xDe(i) + 4, 55]], g(0)); else T.pt(xDe(i), 55, libre || actif === 0 ? 5 : 3); });

  // l'encrier : le col, l'épaule, l'encre
  const e = libre ? 9 : 5; T.trait(cadre(109, 9, 9, 4, T.hd ? 0.9 : 0), e);
  if (T.hd) { const F = [...bezier([110, 12], [110, 14.6], [105, 14.4], [105, 18.4]), [105, 26.6], ...bezier([105, 26.6], [105, 28.4], [105.8, 29], [107.4, 29]), [113.5, 29]]; T.trait([...F, ...F.slice(0, -1).reverse().map(([x, y]) => [227 - x, y])], e); T.trait(bezier([106.4, 21], [110, 22.2], [116, 19.8], [120.6, 21]), e * 0.7); }
  else { T.trait([[110, 12], [105, 17], [105, 27], [107, 29], [120, 29], [122, 27], [122, 17], [117, 12]], e); T.trait([[107, 21], [120, 21]], e * 0.7); }
  // la plume : elle penche à droite, puis à gauche quand l'encrier la gêne
  const s = place > 7 ? -1 : 1, x = xDe(place - 1), bat = Math.sin((pas(t) / 8) * TOUR), haut = actif === 1 || actif === 2 ? 0 : 1 + grille(1 - Math.abs(bat)), P = (a, b) => [x + s * a, LIGNE - 2 - haut + b], pe = bat * 1.5;
  const M = T.hd ? 5 : 1, hampe = bezier([0, 0], [5, -11], [12, -20], [26 + pe, -31], 40 * M), n = libre || actif <= 2 ? 15 : 8, bord = (c, k) => { const R = []; for (let i = 13 * M; i <= 40 * M; i++) { const u = (i - 13 * M) / (27 * M), [a, b] = hampe[i], [a0, b0] = hampe[i - 1], d = Math.hypot(a - a0, b - b0), w = c * k * Math.sin(Math.PI * u ** 0.75) ** 0.7; R.push([a - ((b - b0) / d) * w, b + ((a - a0) / d) * w]); } return R; };
  const A = bord(-1, 4.6), B = bord(1, 5.6), tr = (L, q, o) => T.trait(L.map(([a, b]) => P(a, b)), q, o);
  T.cacher([...A, ...[...B].reverse()].map(([a, b]) => P(a, b)));
  tr(hampe.slice(11 * M), n * 0.7); tr(A, n); tr(B, n);
  for (let i = 5; i < 26; i += 4) { tr([hampe[(13 + i - 3) * M], B[i * M]], n * 0.4); }
  if (T.hd) { const h = hampe[13 * M]; tr(bezier([0, 0], [-0.4, -3.4], [1.4, -6.6], h, 16), n); tr(bezier([0, 0], [2.8, -2], [4.6, -4.6], h, 16), n); tr([[0.5, -0.8], [2.3, -4]], n * 0.6); }
  else { tr([[0, 0], [0, -4], [4, -9]], n); tr([[0, 0], [3, -4], [4, -9]], n); }

  // en bas, chacun sous sa main, et rien d'autre
  petitAuCentre(T, 16, 59, `${place}/${PLACES}`, g(0));
  for (let k = -2; k <= 2; k++) { const c = SIGNES[(rang + k + SIGNES.length) % SIGNES.length]; petitAuCentre(T, 48 + k * 7, 59, c === ' ' ? '-' : c, k ? (libre ? 5 : actif === 1 ? 7 : 3) : g(1)); }
  [['AB', 0], ['ab', 1]].forEach(([, k]) => { const x0 = 70 + k * 13, q = casse === k ? g(2) : libre || actif === 2 ? 5 : 3; if (!k) petit(T, x0, 59, 'AB', q); else minus(T, x0, 59, q); });
  petitAuCentre(T, 112, 59, QUOI[quoi], g(3));
}
/** « ab », en points : quatre de haut pour la panse, cinq pour la hampe. */
function minus(T, x, y, n) {
  T.textes.push({ x, y, l: 8, h: 5, s: 'ab' }); if (T.sansTexte) return;
  if (T.hd) { T.trait([...arc(x + 1.4, y + 2.6, 1.4, 1.4, 0.25, 1.25)], n); T.trait([[x + 2.8, y + 1.2], [x + 2.8, y + 4]], n); T.trait([[x + 5.2, y], [x + 5.2, y + 4]], n); T.trait(arc(x + 6.6, y + 2.6, 1.4), n); return; }
  ['....#...', '.##.#...', '#.#.##..', '#.#.#.#.', '.##.##..'].forEach((l, j) => [...l].forEach((c, i) => c === '#' && T.pt(x + i, y + j, n)));
}

/** La pieuvre cachée : l'encre, c'est elle. Elle sort de l'encrier et suit la pointe des yeux. */
export function cachette(T, { v }, t, vie) {
  if (!vie) return; const b = Math.sin((pas(t) / 8) * TOUR); T.fenetre(0, 0, 127, 8);
  mini(T, 113, 8 + (1 - vie) * 9 + (b > 0.6 ? 1 : 0), { pose: 'guette', r: 3.7, du: v[0] > 11 ? 0 : -0.35, dv: 0.25, cache: false }); T.fenetre();
}
