// FREEZE : un flocon. Le son gelé pousse en cristal, puis ne bouge plus. Sa taille est le morceau de son qu'il tient ; la
// diffusion ramifie ses branches ; la hauteur le fait monter ou descendre dans l'air.
import { borne, grille, hasard, lisse, mel, TOUR } from './toile.js';
import { fin, finAuCentre, grisMot, grisNombre, petit, petitAuCentre } from './lettres.js';
import { pas, secondes } from './musique.js';
import { mini } from './poulpe.js';

export const FICHE = {
  titre: 'EFFECT · FREEZE', figure: 'un flocon de neige',
  molettes: [
    { nom: 'SIZE', de: 10, a: 2000, app: 'la durée du son gelé, en ms (exponentielle)', clic: 'geler, dégeler' },
    { nom: 'DIFFUSE', de: 0, a: 100, app: 'la diffusion', clic: 'geler, dégeler' },
    { nom: 'PITCH', de: -24, a: 24, app: 'la hauteur, en demi-tons', clic: 'geler, dégeler' },
    { nom: 'MIX', de: 0, a: 100, app: 'la part de l’effet', clic: 'geler, dégeler' },
  ],
  donnees: [{ cle: 'gele', quoi: 'depuis combien de pas le son est gelé (−1 : il ne l’est pas) ; le flocon pousse en deux temps, puis se fige', quand: 'quand on gèle, quand on dégèle' }, { cle: 't', quoi: 'la position du morceau (le scintillement, la neige)', quand: 'message position' }],
  repos: { v: [400, 60, 7, 80], t: secondes(20) },
  tourne: { actif: 1, v: [400, 100, 7, 80] },
  boucle: 32,
};

export function dessiner(T, { v, actif, gele }, t) {
  const libre = actif < 0, k = pas(t), p = k % 32, age = gele ?? p, long = borne(Math.log(v[0] / 10) / Math.log(200)), diff = v[1] / 100, mix = mel(0.36, 1, v[3] / 100);
  // il pousse en deux temps, se fige ; l'aperçu fond à la fin de sa boucle
  const pousse = age < 0 ? 0.25 : lisse(age / 8) * (gele === undefined ? 1 - lisse((p - 28) / 4) : 1) * 0.86 + 0.14;
  const C = [96, Math.round(21 - v[2] * 0.42)], R = mel(11, 25, long), n = 15 * mix;
  // la neige autour, qui tombe
  for (let i = 0; i < 9; i++) { const x = 68 + 58 * hasard(i, 2), y = (hasard(i, 5) * 42 + k * (i % 2 ? 1.5 : 3)) % 42; if (Math.hypot(x - C[0], y - C[1]) > R + 3) T.pt(x, y, libre ? 6 : 3); }
  T.fenetre(0, 0, 127, 42);
  const r = R * pousse, eclat = Math.floor(age) % 6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TOUR, u = [Math.sin(a), -Math.cos(a)], q = [-u[1], u[0]], P = (d, l) => [C[0] + u[0] * d + q[0] * l, C[1] + u[1] * d + q[1] * l];
    T.trait([C, P(r, 0)], (s) => n * (actif === 1 ? 0.5 : 1) * mel(0.75, 1, s));
    // les rameaux : trois étages, l'un après l'autre avec la diffusion, à soixante degrés, le plus long au milieu
    const m = 0.35 + diff * 2.65, ou = [0.6, 0.84, 0.36], lg = [0.38, 0.22, 0.2];
    for (let j = 0; j < 3; j++) { const e = borne(m - j) * borne((pousse - ou[j]) * 6 + 0.2), l = R * lg[j] * e; if (l < 1.2 || R * lg[j] < 2) continue; const d = grille(R * ou[j] * Math.min(1, pousse * 1.1) * 0.866) / 0.866; for (const z of [-1, 1]) T.trait([P(d, 0), P(d + l * 0.5, z * l * 0.866)], n * (actif === 1 ? 1 : 0.7)); }
    if (i === eclat && age >= 8) T.pt(...P(r, 0), n);
  }
  T.fenetre();
  // à gauche en haut, sa taille et ses branches ; à droite en bas, sa hauteur et sa part ; son nom en bas à gauche
  const ms = v[0], d = ms < 1000 ? [String(Math.round(ms)), ''] : [(ms / 1000).toFixed(1), 'S'], b = Math.round(v[2]), x0 = d[1] ? 14 : 16;
  petitAuCentre(T, 16, 1, 'SIZE', grisMot(actif, 0)); { const l = finAuCentre(T, x0, 8, d[0], 3, grisNombre(actif, 0)); if (d[1]) petit(T, x0 + Math.ceil(l / 2) + 2, 16, d[1], grisNombre(actif, 0) * 0.6); }
  petitAuCentre(T, 48, 1, 'DIFFUSE', grisMot(actif, 1)); finAuCentre(T, 48, 8, String(Math.round(v[1])), 3, grisNombre(actif, 1));
  petitAuCentre(T, 80, 44, 'PITCH', grisMot(actif, 2)); finAuCentre(T, 80, 51, b > 0 ? '+' + b : String(b), 3, grisNombre(actif, 2));
  petitAuCentre(T, 112, 44, 'MIX', grisMot(actif, 3)); finAuCentre(T, 112, 51, String(Math.round(v[3])), 3, grisNombre(actif, 3));
  fin(T, 1, 47, 'FREEZE', 4, libre ? 15 : 7, 2);
}

/** La pieuvre cachée : elle sort de derrière le nom, regarde tomber un flocon à elle, et ferme les yeux quand il se pose. */
export function cachette(T, etat, t, vie) {
  if (vie <= 0) return; const p = pas(t) % 16, x = 50, y = 45, tombe = borne(p / 11), pose = p > 11 && p < 14.5, fy = grille(mel(20, y - 14, tombe)), fx = grille(x + 4 * Math.sin(tombe * 7) * (1 - tombe));
  T.fenetre(0, 0, 62, 45); mini(T, x, y + 14 * (1 - vie), { r: 3.8, cache: false, humeur: pose ? 'clos' : 'ouverts', du: pose ? 0 : (fx - x) * 0.09, dv: pose ? 0 : -0.35 });
  if (vie > 0.9 && p < 14.5) { const n = 13 * Math.min(1, p * 0.8, (14.5 - p) * 0.8); if (T.hd) { for (let i = 0; i < 6 && fy >= 22; i++) { const a = (i / 6) * TOUR + tombe * 2, s = Math.sin(a), c = -Math.cos(a), P = (d, l) => [fx + s * d - c * l, fy + c * d + s * l]; T.trait([[fx, fy], P(2.6, 0)], n); T.trait([P(2.3, -0.7), P(1.5, 0), P(2.3, 0.7)], n * 0.7); } } else if (!(fy < 23)) { T.pt(fx, fy, n); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) T.pt(fx + a, fy + b, n * 0.6); } } T.fenetre();
}
