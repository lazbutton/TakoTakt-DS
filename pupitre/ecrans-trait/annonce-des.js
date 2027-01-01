// UNE ANNONCE, quand on varie un son ou un motif : la pieuvre jette deux dés. Ils rebondissent et s'arrêtent.
import { borne, cadre, lisse, mel } from './toile.js';
import { finADroite, petit } from './lettres.js';
import { pieuvre } from './poulpe.js';
import { pas, secondes } from './musique.js';

const RIEN = { nom: '' }, SOL = 60;
export const FICHE = {
  titre: 'MOMENT · VARY', figure: 'la pieuvre jette deux dés',
  molettes: [RIEN, RIEN, RIEN, RIEN],
  donnees: [{ cle: 'nom', quoi: 'le nom de ce qu’on varie (un son, un motif)', quand: 'au début' }, { cle: 'des', quoi: 'deux chiffres de 1 à 6, tirés avec la variation', quand: 'au début' }, { cle: 't', quoi: 'l’âge de l’annonce', quand: 'à chaque image' }],
  repos: { v: [0, 0, 0, 0], nom: 'ACID', des: [5, 3], t: secondes(9) }, tourne: { nom: 'CARILLON GRAVE', des: [2, 6], t: secondes(3.5) }, boucle: 16,
};
const FACES = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
function de(T, x, y, a, n, face) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, y + u * s + v * c], Q = (T.hd ? cadre(-8, -8, 17, 17, 2.2) : [[-8, -8], [8, -8], [8, 8], [-8, 8], [-8, -8]]).map(([u, v]) => P(u, v)); T.cacher(Q); T.trait(Q, n);
  if (T.hd) { for (const [u, v] of FACES[face]) { const [i, j] = P(u * 4.5, v * 4.5); T.trait([[i, j], [i + 0.01, j]], n, { e: 2.6 }); } return; }
  for (const [u, v] of FACES[face]) { const [i, j] = P(u * 4.5, v * 4.5); for (const e of [0, 1]) for (const f of [0, 1]) T.pt(Math.floor(i) + e, Math.floor(j) + f, n); }
}
export function dessiner(T, { nom, des }, t) {
  const p = pas(t) % 16, jet = borne((p - 2) / 0.8), pret = lisse(p / 1.6), fini = lisse((p - 14) / 1.8), geste = lisse(jet) * (1 - lisse((p - 6) / 2));
  // la main : en arrière, puis d'un coup vers l'avant, et elle reste ouverte
  const main = p < 2 ? [mel(44, 34, pret), mel(48, 20, pret)] : [mel(34, 58, lisse(jet)) - 14 * (1 - geste) * (jet >= 1), mel(20, 34, lisse(jet)) + 14 * (1 - geste) * (jet >= 1)];
  pieuvre(T, { x: 21, y: 44, r: 10, rot: mel(-0.02 * pret, 0.045, geste), ey: 1 }, { sol: SOL, d: { main, coude: 6 }, g: { pied: 0 }, du: mel(0.5, 2.2, lisse(jet)), dv: mel(0, -1.5, lisse(jet)) });
  des.forEach((f, i) => {
    const u = borne((p - 2.5 - i * 0.25) / 5.5), bas = SOL - 8, x1 = [78, 108][i], n = 15 * (1 - fini);
    if (p < 2.5 + i * 0.25) { if (p < 2.6) { const [a, b] = main; for (const [z, w] of [[-2, -5], [3, -4]].slice(i, i + 1)) T.trait([[a + z, b + w], [a + z + 3, b + w], [a + z + 3, b + w + 3], [a + z, b + w + 3], [a + z, b + w]], 15); } return; }
    if (n < 2) return;
    // trois bonds, chacun plus petit que l'autre
    const b = u < 0.4 ? Math.sin(Math.PI * (0.35 + 0.65 * (u / 0.4))) * 24 : u < 0.72 ? Math.sin((Math.PI * (u - 0.4)) / 0.32) * 11 : u < 1 ? Math.sin((Math.PI * (u - 0.72)) / 0.28) * 3 : 0, x = mel(58, x1, 1 - (1 - u) ** 1.7);
    de(T, u < 1 ? x : x1, u < 1 ? bas - b : bas, u < 1 ? (1 - u) ** 1.5 * (i ? 9 : -8) : 0, n, u < 0.72 ? ((f + Math.floor(u * 9)) % 6) + 1 : f);
  });
  finADroite(T, 125, 3, 'VARY', 4, 15); petit(T, 3, 5, nom, 8);
}
