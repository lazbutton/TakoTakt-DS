// LA SCÈNE RISE, AVEC ELLE : elle décolle comme une fusée. Elle se ramasse et tremble pendant une mesure ; au premier temps de
// la suivante elle part, ses bras joints pour flamme, et traverse les nuages ; puis elle file, et c'est le ciel qui descend.
import { arc, borne, grille, hasard, lisse, mel } from './toile.js';
import { court, finADroite, largeurFin } from './lettres.js';
import { nageuse, pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 58, X = 30, FEU = 12;
export const FICHE = {
  titre: 'SCENE · RISE', figure: 'la pieuvre décolle comme une fusée',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'nom', quoi: 'le nom de la scène qui commence, neuf lettres au plus', quand: 'quand elle change' },
    { cle: 't', quoi: 'la position, 0 au premier temps de la scène (le compte, le départ au quatrième temps)', quand: 'message position' },
  ],
  repos: { v: [0, 0, 0, 0], nom: 'RISE', t: secondes(26.6) }, tourne: { t: secondes(13.6) }, boucle: 32,
};
/** De la fumée : des ronds qui roulent des deux côtés. */
function fumee(T, a, sol) {
  for (let i = 0; i < 10; i++) { const c = i % 2 ? 1 : -1, n = i >> 1, v = a - n * 0.7; if (v < 0) continue; const r = 2.5 + 3.5 * (1 - Math.exp(-v * 0.5)) * mel(0.7, 1.2, hasard(i, 5)), x = X + c * (4 + (1 - Math.exp(-v * 0.35)) * (14 + n * 4)), g = 11 * (1 - v / 9); if (g < 3) continue; const R = arc(x, sol - r + 1, r); T.cacher(R); T.trait(R, g); }
}
export function dessiner(T, { nom: entier }, t) {
  const nom = court(entier, 9), p = ((pas(t) % 32) + 32) % 32, a = p - FEU, parti = a >= 0;
  // la montée : l'image la suit après un instant ; `h` : de combien le monde est descendu
  const h = parti ? 2.2 * a * a : 0, sol = grille(SOL + Math.min(200, h * 0.8)), y = parti ? mel(43, 26, lisse(a / 5)) + 0.8 * Math.sin(p * 1.57) : 43;
  // des traits de vitesse, et les étoiles qui descendent
  if (a > 2) for (let i = 0; i < 9; i++) { const x = grille(hasard(i, 41) * 56) + 2, v = 5 + 5 * hasard(i, 42), q = ((hasard(i, 43) * 90 + a * v) % 90) - 14; if (Math.abs(x - X) > 14 && !(T.hd && [...Array(i).keys()].some((j) => Math.abs(hasard(j, 41) * 56 + 2 - x) < 2.5))) T.trait([[x, q], [x, q + v * 0.9 * lisse((a - 2) / 4)]], 6); }
  if (sol < 70) T.trait([[T.hd ? -1 : 0, sol], [58, sol]], 8);
  if (!parti) {
    // elle se ramasse, de plus en plus, et tremble
    const k = lisse(p / 11), tremble = k * 0.9 * Math.sin(p * 5.1), bat = Math.exp(-(p % 4) * 0.8);
    pieuvre(T, { x: X + tremble, y: 43 + 5 * k + bat, r: 10, ex: 1 + 0.13 * k, ey: 1 - 0.16 * k }, { sol: SOL - 1, humeur: p > 7 ? 'effort' : 'ouverts', dv: 1.5 });
  } else {
    const e = 0.16 * Math.exp(-a * 0.4), C = { x: X, y, r: 10, ex: 1 - e, ey: 1 + e * 1.6 };
    nageuse(T, C, { elan: 0, phase: p / 2, long: 24, humeur: a > 7 ? 'rire' : 'effort', cache: true });
    // sa flamme : ce qui s'échappe au bout de ses bras, et bat
    const bas = y + 26, f = 5 + 3 * Math.exp(-(p % 4) * 0.6); for (const [u, l] of [[-4, 0.6], [0, 1], [4, 0.6]]) T.trait([[X + u, bas], [X + u * 0.8, bas + f * l + (hasard(Math.floor(p * 2), u) - 0.5) * 2]], 11);
  }
  if (a > -0.4 && a < 9) { const s = Math.min(SOL, sol); if (sol < 90) fumee(T, a + 0.4, sol); }
  const R = [5, 4, 3, 2].find((q) => largeurFin(nom, q) <= (q > 3 ? 60 : 66)) ?? 2; finADroite(T, 125, parti ? grille(mel(60 - 4 * R, 3, lisse((a - 0.6) / 4.5))) : 60 - 4 * R, nom, R, 15);
}
