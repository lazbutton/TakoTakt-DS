// UN MOMENT, quand on passe à un arpège ou à des sons pincés : la pieuvre joue de la harpe. Une corde par note de la
// gamme, la plus longue à la plus grave ; celle qu'elle pince vibre, et ses deux bras se partagent les cordes.
import { bezier, borne, mel, TOUR } from './toile.js';
import { largeurFin } from './lettres.js';
import { souple } from './poulpe.js';
import { NOTES, pas } from './musique.js';
import { debout, doux, enseigne, fiche, suivre } from './joue-piano.js';

export const FICHE = fiche('PLUCKS', 'la pieuvre à la harpe', 'ARP', 'GOMME', NOTES.ARP, 6.3, 12.3);
const CORDES = 13, xDe = (i) => 13 + i * 4;
/** La console, en haut, et la table, en biais : ce que chaque corde relie. */
const CONSOLE = [...bezier([6, 5], [14, 0], [22, 5], [30, 10]), ...bezier([30, 10], [40, 16], [52, 15], [65, 5])];
const hautDe = (x) => { for (let i = 1; i < CONSOLE.length; i++) if (CONSOLE[i][0] >= x) { const [a, b] = CONSOLE[i - 1], [c, d] = CONSOLE[i]; return mel(b, d, (x - a) / (c - a || 1)); } return 8; }, basDe = (x) => mel(61, 6, borne((x - 8) / 58) ** 1.25);

export function dessiner(T, { piste, son, notes }, t) {
  const ns = [...new Set(notes.map((q) => q.n))].sort((a, b) => a - b), g = Math.min(...ns), d = Math.max(...ns), corde = (n) => Math.round(mel(1, CORDES - 4, d > g ? (n - g) / (d - g) : 0.5));
  const S = suivre(notes, t), b = Math.sin((pas(t) / 8) * Math.PI), C = { x: 91, y: 45, r: 11, rot: -0.03 + 0.012 * b };
  // le cadre : la colonne, la console, la table
  T.trait([[6, 5], [6, 60]], 10); T.trait([[3, 62], [14, 62]], 10); T.trait(CONSOLE, 10); T.trait(Array.from({ length: 30 }, (_, i) => { const x = mel(8, 66, i / 29); return [x, basDe(x)]; }), 10); T.trait([...(T.hd ? [] : [[9, 63]]), ...Array.from({ length: 28 }, (_, i) => { const x = mel(12, 69, i / 27); return [x, T.hd ? basDe(x - 3) + 2.5 : Math.min(63, basDe(x - 3) + 2.5)]; })], 5);
  // les cordes : chacune garde la mémoire de sa dernière note
  for (let i = 0; i < CORDES; i++) {
    const x = xDe(i), y0 = hautDe(x) + 2, y1 = basDe(x) - 2; if (y1 - y0 < 3) continue;
    let a = 0; for (const q of notes) if (corde(q.n) === i) a = Math.max(a, q.f * Math.exp(-((((pas(t) - q.p) % 16) + 16) % 16) * 0.55));
    if (a < 0.18) { T.trait([[x, y0], [x, y1]], 5); continue; }
    for (const s of [-1, 1]) T.trait(Array.from({ length: 21 }, (_, j) => [x + s * 1.9 * a * Math.sin((j / 20) * TOUR / 2), mel(y0, y1, j / 20)]), mel(6, 15, a));
  }
  // elle : le bras du dessus prend les cordes paires de la partition, celui du dessous les autres
  const mains = [0, 1].map((k) => { const M = notes.filter((_, i) => i % 2 === k), q = suivre(M.length ? M : notes, t, 1.8), X = mel(xDe(corde(q.ici.n)), xDe(corde(q.apres.n)), q.k), m = mel(hautDe(X), basDe(X), k ? 0.66 : 0.36); return [X + 1 + 2.5 * Math.exp(-q.ici.age * 1.4) + 3 * Math.sin(q.k * Math.PI), m]; });
  debout(T, C, { sol: 62, du: -2.2, dv: -0.5, humeur: 'ouverts', g: { main: mains[1], coude: 5 } });
  T.trait(doux(T, souple([...(T.hd ? [[C.x - 3.2, C.y + 3.4]] : [[C.x - 8, C.y + 4]]), [C.x - 13, C.y - 1], [mel(C.x - 13, mains[0][0], 0.45), mains[0][1] + 3], mains[0]])), 15);
  enseigne(T, 126, 1, piste, son, { r: largeurFin(piste, 4) > 38 ? 3 : 4, max: 52, large: 25, droite: true });
}
