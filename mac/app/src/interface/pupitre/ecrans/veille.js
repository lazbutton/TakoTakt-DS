// LE REPOS : après cinq minutes sans rien, une méduse traverse la nuit. Très peu de lumière, jamais au même endroit : la dalle
// se marque. Gravé dans la carte : dix secondes qui se referment.
import { arc, mel, TOUR } from './toile.js';

const RIEN = { nom: '' }, DUREE = 10;
export const FICHE = {
  titre: 'AU REPOS', figure: 'une méduse, la nuit',
  molettes: [RIEN, RIEN, RIEN, RIEN], donnees: [],
  repos: { v: [0, 0, 0, 0], t: 2.3 }, tourne: { t: 6.1 }, boucle: (DUREE * 140) / 15,
};
/** Où elle est à l'instant u (0 à 1) : une boucle large, à toute la hauteur. */
const ou = (u) => [64 + 47 * Math.sin(u * TOUR), 27 + 15 * Math.sin(2 * u * TOUR + 0.6)];

export function dessiner(T, _, t) {
  const u = (t / DUREE) % 1, [x, y] = ou(u), b = (t * 0.8) % 1, serre = b < 0.3 ? Math.sin((b / 0.3) * Math.PI / 2) : Math.cos(((b - 0.3) / 0.7) * Math.PI / 2), rx = 10 - 2.6 * serre, ry = 8 + 2 * serre;
  const [xa, ya] = ou(u - 0.05), penche = (x - xa) * 0.5;
  T.trait(arc(x, y, rx, ry, -0.25, 0.25), 8);
  // le bord ondule, les bras traînent derrière elle
  const bord = []; const N = T.hd ? 80 : 24, M = T.hd ? 60 : 20; for (let k = 0; k <= N; k++) bord.push([x - rx + (2 * rx * k) / N, y + 1.2 * Math.abs(Math.sin((k / N) * Math.PI * 4))]); T.trait(bord, 6);
  for (let i = 0; i < 5; i++) { const P = [], l = [13, 19, 23, 18, 12][i]; for (let k = 0; k <= M; k++) { const s = k / M; P.push([x + (i - 2) * rx * 0.4 * (1 - 0.3 * s) - penche * s * 1.6 + 1.7 * s * Math.sin(s * 6 - t * TOUR * 0.8 + i * 1.3), y + (T.hd ? 1.3 : 2) + s * l * (1 + 0.15 * serre) - (y - ya) * s * 0.8]); } T.trait(P, (s) => mel(7, 2.5, s)); }
}
