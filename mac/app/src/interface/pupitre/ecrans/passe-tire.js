// PASSAGE : elle tire la page suivante par le bord, comme une nappe, arc-boutée, et sort de l'autre côté avec le coin.
import { borne, grille, H, mel } from './toile.js';
import { bras, corps, place, regard, souple, tete } from './poulpe.js';
import { coller, DUREE, tour } from './passages.js';

/** En haute définition : du noir de part et d'autre d'une ligne, pour que les deux pages n'y arrivent pas en escalier. */
const ourlet = (T, P, w = 1.3) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = Math.hypot(c - a, d - b); if (l < 1e-6) continue; const u = (-(d - b) / l) * w, v = ((c - a) / l) * w, x = ((c - a) / l) * 0.4, y = ((d - b) / l) * 0.4; T.cacher([[a + u - x, b + v - y], [c + u + x, d + v + y], [c - u + x, d - v + y], [a - u - x, b - v - y]]); } };
/** En haute définition : un bras part juste du cou, même quand elle se penche ; l'écart se perd en route. */
const raccord = (P, [x, y], m = 8) => { const u = x - P[0][0], v = y - P[0][1]; return P.map(([a, b], i) => { const k = Math.max(0, 1 - i / m); return [a + u * k, b + v * k]; }); };
const RIEN = { nom: '' };
export const FICHE = {
  titre: 'PASSAGE · PULL', figure: 'la pieuvre tire la page suivante',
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
  const p = k * 7, B = grille(128 * (1 - k) ** 1.7 - 3 * k), tend = 1 - k;
  // le bord de la nappe : deux coins pincés dans ses mains, et l'étoffe qui traîne entre eux
  const mains = [[B, 17], [B, 45]], N = souple([[B + 15 * tend + 4, -2], [B + 6, 6], mains[0], [B + 5, 23], [B + 8 * tend + 3, 31], [B + 5, 39], mains[1], [B + 6, 56], [B + 15 * tend + 4, 66]], 10);
  const X = new Float32Array(H).fill(128); for (let i = 1; i < N.length; i++) { const [a, b] = [N[i - 1], N[i]]; for (let y = Math.max(0, Math.ceil(a[1])); y <= Math.min(H - 1, b[1]); y++) X[y] = mel(a[0], b[0], b[1] === a[1] ? 0 : (y - a[1]) / (b[1] - a[1])); }
  coller(T, avant, (x, y) => pale * (1 - borne(x - X[y] + 0.5))); if (!T.hd) for (let i = 0; i < T.p.length; i++) if (T.p[i] < 3.2) T.p[i] = 0; // les gris trop faibles ne valent pas leur poids
  coller(T, apres, (x, y) => borne(x - X[y] + 0.5), Math.max(0, B));
  // deux plis derrière les mains, puis elle, penchée en arrière de tout son poids
  if (T.hd) ourlet(T, N); T.trait(N, 15); for (const [x, y] of mains) T.trait([[x + 4, y], [x + 12 + 10 * tend, y + (y < 30 ? 2 : -2)]], 8 * tend + 3);
  const C = { x: B - 27, y: 40, r: 12, rot: -0.075 - 0.02 * tend, ey: 0.97 }, P = corps(C, bras(C, -1, { sol: 61, hanche: 9, pied: -3 }), souple([[C.x + 3, C.y], [C.x + 9, 61], [C.x + 13, 47], mains[1]], 10));
  if (T.hd) {
    const G = raccord(bras(C, -1, { sol: 61, hanche: 9, pied: -3 }), place(C, -3, 0)), D = raccord(souple([[C.x + 3, C.y], [C.x + 7.5, 58], [C.x + 9.4, 60.5], [C.x + 11, 57], [C.x + 14.5, 47.5], mains[1]], 16), place(C, 3, 0), 16);
    T.cacher(tete(C)); T.trait(corps(C, G, D), 15); T.trait(souple([place(C, 3.4, 1.5), [C.x + 10, 36], [C.x + 17, 24.5], mains[0]], 16), 15);
  } else { T.cacher(tete(C)); T.trait(P, 15); T.trait(souple([[C.x + 4, C.y + 1], [C.x + 10, 37], [C.x + 16, 25], mains[0]], 10), 15); } regard(T, C, 'effort', { du: 1.5 });
}
