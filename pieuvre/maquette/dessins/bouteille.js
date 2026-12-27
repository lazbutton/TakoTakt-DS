// PENDANT QU'ON ÉCRIT LE MORCEAU SUR LE DISQUE : une bouteille à la mer, un message dedans. Elle part du bord, tout près,
// et s'éloigne avec ce qui est fait ; à 100 elle passe l'horizon, et il n'y reste qu'un éclat.
import { arc, bezier, borne, grille, hasard, mel, TOUR } from './toile.js';
import { fin, petit } from './lettres.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, BOUCLE = 64;
export const FICHE = {
  titre: 'MOMENT · EXPORT', figure: 'une bouteille à la mer',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'fait', quoi: 'ce qui est écrit, de 0 à 100', quand: 'dix fois par seconde pendant l’export' }, { cle: 'nom', quoi: 'le nom du fichier, court', quand: 'au début' }],
  // `film` : l'aperçu animé, où l'export avance tout seul ; l'app ne s'en sert pas
  repos: { v: [0, 0, 0, 0], film: 1, nom: 'OCTOPUS', t: secondes(6.6) }, tourne: { film: 0, fait: 100, t: secondes(4) }, boucle: BOUCLE,
};
const MER = 9;
/** La bouteille, debout dans l'eau, qui penche de `a` (en tours) ; (x, y) : là où l'eau la coupe ; `k` : sa taille. */
function bouteille(T, x, y, k, a, flot) {
  const c = Math.cos(a * TOUR), s = Math.sin(a * TOUR), P = (l) => l.map(([u, v]) => [x + (u * c - v * s) * k, y + (u * s + v * c) * k]);
  const flanc = [[6.6, 6], [6.6, -9], ...bezier([6.6, -9], [6.6, -14], [2.6, -13], [2.6, -17]), [2.6, -22]], corps = P([...flanc, ...flanc.map(([u, v]) => [-u, v]).reverse()]);
  T.cacher(corps); T.trait(corps, 15);
  if (k > 0.5) { T.trait(P([[-4, -22], [4, -22]]), 15); T.trait(P([[-2, -22], [-2, -26], [2, -26], [2, -22]]), 10); } else T.trait(P([[0, -21], [0, -25]]), 9);
  if (T.hd && k > 0.4) { // le message : une feuille roulée, son bord qui dépasse, un ruban
    const R = (u, v) => [u, v], f = 9 * borne((k - 0.4) * 5); T.trait(P([R(-2.8, -11), R(-2.8, -3)]), f); T.trait(P([R(2.6, -11), R(2.6, -3)]), f); T.trait(P(arc(-0.1, -11, 2.7, 0.9)), f); T.trait(P(arc(-0.1, -3, 2.7, 0.9, 0.25, 0.75)), f); T.trait(P(arc(0.3, -11, 1.2, 0.4)), f * 0.7);
    for (const v of [-7.4, -6.2]) T.trait(P(arc(-0.1, v, 2.7, 0.9, 0.25, 0.75)), f);
  } else if (k > 0.55) { const R = P([[-3, -2], [-3, -11], [2.6, -11], [2.6, -2], [-3, -2]]); T.trait(R, 9); T.trait(P([[-3, -6.5], [2.6, -6.5]]), 9); }
  // l'eau passe devant elle, et fait deux rides
  const l = 13 * k, eau = Array.from({ length: 33 }, (_, i) => { const u = i / 32; return [mel(x - l, x + l, u), y + Math.sin((u * 2 + flot) * TOUR) * 0.8 * k]; });
  T.cacher([...eau, [x + l, y + 12 * k], [x - l, y + 12 * k]]); T.trait(eau, 11);
  if (k > 0.4) T.trait([[x - l * 0.6, grille(y + 5 * k)], [x + l * 0.5, grille(y + 5 * k)]], 6);
}

/** Sa route, du bord jusqu'à l'horizon. */
const route = (f) => [mel(23, 40, f), mel(56, MER, 1 - (1 - f) ** 1.3)];
export function dessiner(T, { fait = 0, nom, film }, t) {
  const p = pas(t); if (film) fait = Math.min(100, Math.floor(((p % BOUCLE) / (BOUCLE - 10)) * 101));
  const f = fait / 100, loin = f ** 0.75, k = mel(1.5, 0.16, loin), [x, y] = route(f), flot = p / 16;
  // l'horizon, puis des vagues, de plus en plus grandes vers nous
  T.trait([[0, MER], [127, MER]], 6);
  for (let r = 0; r < 6; r++) {
    const Y = MER + [4, 9, 16, 25, 36, 49][r], l = [3, 5, 8, 11, 15, 20][r], e = [17, 24, 31, 40, 52, 70][r], d = ((p / BOUCLE) * e * [2, 2, 1, 1, 1, 1][r]) % e;
    for (let q = -1; q < 128 / e + 1; q++) { const X = q * e + hasard(r, 3) * e + d, g = mel(3, 6, r / 5); T.trait(Array.from({ length: 9 }, (_, i) => [X + (i / 8) * l, Y - Math.sin((i / 8) * Math.PI) * mel(0, 1.6, r / 5)]), (_, a) => g * borne((55 - a) / 8)); }
  }
  // son sillage : là d'où elle vient
  for (let u = 0; u < f - 0.12 * k - 0.03; u += 0.045) { const [a, b] = route(u); T.pt(a, b, 11); }
  if (fait < 100) bouteille(T, x, y + Math.sin((p / 8) * TOUR) * 1.2 * k, k, 0.03 + 0.025 * Math.sin((p / 16) * TOUR), flot);
  else { // passée : un éclat, là où on l'a perdue de vue
    const [X, Y] = route(1), n = 0.6 + 0.4 * Math.cos((p / 4) * TOUR); T.pt(X, Y, 15);
    for (const [a, b, l] of [[1, 0, 8], [-1, 0, 8], [0, -1, 7], [0, 1, 7]]) T.trait([[X + a * 3, Y + b * 3], [X + a * grille(mel(4, l, n)), Y + b * grille(mel(4, l, n))]], 15);
    for (const [a, b] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) T.pt(X + a * 3, Y + b * 3, 9);
  }
  fin(T, 62, 18, 'EXPORT', 3, 15); petit(T, 63, 35, nom, 8); fin(T, 62, 45, String(fait), 4, 15);
}
