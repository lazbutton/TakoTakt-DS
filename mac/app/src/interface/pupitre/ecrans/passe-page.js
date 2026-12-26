// PASSAGE : elle prend le coin de la page et le tourne. Le pli traverse l'écran ; au dos de la feuille, l'ancienne page se
// devine à l'envers.
import { borne, H, L, mel } from './toile.js';
import { bras, corps, place, regard, souple, tete } from './poulpe.js';
import { coller, DUREE, photo, tour } from './passages.js';

/** En haute définition : du noir de part et d'autre d'une ligne, pour que les deux pages n'y arrivent pas en escalier. */
const ourlet = (T, P, w = 1.3) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (l < 1e-6) continue; const u = (-(d - b) / l) * w, v = ((c - a) / l) * w, x = ((c - a) / l) * 0.4, y = ((d - b) / l) * 0.4; T.cacher([[a + u - x, b + v - y], [c + u + x, d + v + y], [c - u + x, d - v + y], [a - u - x, b - v - y]]); } };
/** En haute définition : un bras part juste du cou, même quand elle se penche ; l'écart se perd en route. */
const raccord = (P, [x, y], m = 8) => { const u = x - P[0][0], v = y - P[0][1]; return P.map(([a, b], i) => { const k = Math.max(0, 1 - i / m); return [a + u * k, b + v * k]; }); };
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'PASSAGE · TURN', figure: 'la pieuvre tourne la page',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [
    { cle: 'avant', quoi: 'l’image de la page qu’on quitte', quand: 'une fois, au départ' }, { cle: 'apres', quoi: 'l’image de la page qui vient', quand: 'à chaque image' },
    { cle: 'k', quoi: 'où en est le passage, de 0 à 1 ; sept images', quand: 'à chaque image' },
  ],
  repos: { v: [0, 0, 0, 0], t: 0.5 + (3 / 7) * DUREE }, tourne: { t: 1.7 + (4 / 7) * DUREE }, boucle: 33.6,
};

export function dessiner(T, etat, t) {
  const o = etat.apres ? etat : tour(t), { avant, apres } = o, k = etat.k ?? o.k;
  if (k <= 0) return coller(T, avant); if (k >= 1) return coller(T, apres);
  const pale = 1 - 0.66 * Math.min(1, k * 5); // la page qu’on quitte s’efface : le geste est seul à être blanc
  // le pli : une droite, du bas (f) vers le haut (f + b) ; ce qui est à droite se rabat à gauche
  const f = mel(122, -8, k ** 0.8), b = mel(26, 9, k), n = Math.hypot(64, b), nx = 64 / n, ny = b / n, cote = (x, y) => (x - f) * nx + (y - 63) * ny, miroir = (x, y) => { const d = 2 * cote(x, y); return [x - d * nx, y - d * ny]; };
  coller(T, avant, (x, y) => pale * borne(0.5 - cote(x, y))); coller(T, apres, (x, y) => borne(cote(x, y) + 0.5));
  // le dos de la feuille
  const F = [[f, 63], [f + b, -1], [127, -1], [127, 63]].map(([x, y]) => miroir(x, y)); T.cacher(F);
  if (T.hd) T.refleter(photo(T, avant), miroir, F, 0.24); else for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { if (cote(x, y) > -1.5) continue; const [X, Y] = miroir(x, y).map(Math.round); if (X >= 0 && X < L - 1 && Y >= 0 && Y < H) { const v = avant[Y * L + X] * 0.24; if (v > 1.5) T.pt(x, y, v); } }
  if (T.hd) { const u = b / 64, H1 = [[f - 2 * u, 65], [f + b + u, -2]]; ourlet(T, H1, 1.1); ourlet(T, [F[1], F[2], F[3], F[0]], 1.1); T.trait([F[1], F[2], F[3], F[0]], 13); T.trait(H1, 15); } else { T.trait([...F, F[0]], 13); T.trait([[f, 63], [f + b, -1]], 15); }
  // elle tient le coin à deux bras et court avec
  const c = F[3], C = { x: c[0] - 15, y: 45, r: 9, rot: -0.05 }; if (C.x < -18) return;
  const main = [c[0] - 1, Math.min(56, c[1])]; T.cacher(tete(C));
  if (T.hd) { // ses mains juste au bord de la feuille
    const D = [F[0][0] - c[0], F[0][1] - c[1]], l = Math.hypot(...D), prise = [c[0] + (D[0] / l) * 5.5, c[1] + (D[1] / l) * 5.5];
    T.trait(corps(C, raccord(bras(C, -1, { sol: 61, pied: -2 }), place(C, -3, 0)), raccord(souple([[C.x + 2.5, C.y], [C.x + 5, 58], [C.x + 6.4, 60.6], [C.x + 7.8, 57.5], [C.x + 10.5, 51], prise], 16), place(C, 3, 0), 16)), 15); T.trait(souple([place(C, 3.4, 1.4), [C.x + 8.5, C.y - 3.4], [c[0] + 0.4, c[1]]], 14), 15);
  } else { T.trait(corps(C, bras(C, -1, { sol: 61, pied: -3 }), souple([[C.x + 2.5, C.y], [C.x + 6, 61], [C.x + 9, 51], [c[0] + 5, c[1] + 3]], 10)), 15); T.trait(souple([[C.x + 3, C.y - 1], [C.x + 8, C.y - 3], main], 8), 15); }
  regard(T, C, 'ouverts', { du: -2 });
}
