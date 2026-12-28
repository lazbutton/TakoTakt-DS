// L'HARMONIE : un arc. Plus l'accord est loin de la maison, plus la corde est tirée ; à la maison, elle est au repos. On tire la
// corde, l'accord suit. En bas, les quatre accords ; en pointillé, celui que l'app essaierait à cette place, et où il tirerait.
import { bezier, cadre, mel } from '../dessins/toile.js';
import { fin, finAuCentre, largeurPetit, petit } from '../dessins/lettres.js';

const X = 91, Y = 23, HAUT = 20;
/** Où la main tient la corde, pour une tension de 0 à 1 ; et l'inverse. */
export const main = (q) => X - 3 - 30 * q, tensionA = (x) => (X - 3 - x) / 30;
const pointe = (q, s) => [X - 3 * q, Y + s * (HAUT - 3.2 * q)];

export function dessiner(T, { accords, tensions, choisi, joue, propose, tire, aide }) {
  const q = tire ?? tensions[choisi], m = main(q);
  const bois = [-1, 1].map((s) => { const [a, b] = pointe(q, s); return [[a + 4.5, b + s * 2.4], ...bezier([a + 1.2, b + s * 0.8], [a - 0.6, b - s * 1.4], [X + 14, Y + s * 9], [X + 13.5, Y], 24)]; }); T.trait([...bois[0], ...bois[1].reverse().slice(1)], 13, { e: 1.35 });
  T.trait([pointe(q, -1), [m, Y], pointe(q, 1)], 15, { e: tire === undefined ? 1 : 1.3 }); T.trait([[m, Y], [121, Y]], 15); T.trait([[117, Y - 3], [121, Y], [117, Y + 3]], 15); let P = null;
  if (propose && tire === undefined) { const [nom, tq] = propose, p = main(tq), w = largeurPetit(nom) + 6, x = Math.min(p, m) - w - 3; if (Math.abs(p - m) > 1.5) for (const s of [-1, 1]) T.trait([[p, Y], [mel(p, pointe(q, s)[0], 0.86), mel(Y, pointe(q, s)[1], 0.86)]], 12, { tirets: [1.6, 1.9] }); T.trait(cadre(x, Y - 4, w, 9, 1), 14, { tirets: [1.6, 1.6] }); petit(T, Math.round(x + 3), Y - 2, nom, 15); P = { x: x - 2, y: Y - 7, l: w + 6, h: 15 }; }
  fin(T, 1, 1, accords[choisi], 4, 15); petit(T, 1, 23, q > 0.62 ? 'TENSE' : q > 0.05 ? 'AWAY' : 'HOME', 7);
  accords.forEach((a, i) => { const cx = 16 + i * 32; finAuCentre(T, cx, 50, a, 3, i === joue || (joue < 0 && i === choisi) ? 15 : 7); if (i === choisi) T.trait([[cx - 4, 45.5], [cx + 4, 45.5]], 11); else if (aide?.includes(i)) T.trait([[cx - 4, 45.5], [cx + 4, 45.5]], 12, { tirets: [1.4, 1.6] }); }); return P;
}
