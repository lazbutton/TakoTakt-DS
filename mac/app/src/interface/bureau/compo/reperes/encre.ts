// Deux pinceaux de plus que les traits de la fenêtre (../../traits.ts) : un pavé plein, à sa teinte, et beaucoup de filets du
// même gris d'un seul coup.
import { lumiere } from '../../../pupitre/ecrans/toile-hd.js';
import type { Contexte } from '../../page';
import type { Teinte } from '../../traits';

type Toile = Contexte['E'];
const BLANCHE: Teinte = [1, 1, 1];
const couleur = (l: number, [r, v, b]: Teinte): string =>
  `rgb(${Math.round(l * 249 * r)},${Math.round(l * 251 * v)},${Math.round(l * 255 * b)})`;

/** « l » : sa lumière, de 0 à 1. « a » : ce qu'il couvre de ce qui est dessous. */
export function plein(E: Toile, x: number, y: number, large: number, h: number, r: number, l: number, teinte: Teinte | null, a = 1): void {
  const c = E.prendre(E.vue({ z: 1 }));
  c.fillStyle = couleur(l, teinte ?? BLANCHE);
  const avant = c.globalAlpha;
  c.globalAlpha = avant * a;
  c.beginPath();
  c.roundRect(x, y, large, h, Math.min(r, large / 2, h / 2));
  c.fill();
  c.globalAlpha = avant;
} // prettier-ignore
export function filets(
  E: Toile,
  segments: readonly (readonly [x1: number, x2: number, y: number])[],
  n: number,
  gras = 0.6,
): void {
  if (segments.length === 0) return;
  const c = E.prendre(E.vue({ z: 1 }));
  c.strokeStyle = couleur(lumiere(n), BLANCHE);
  c.lineWidth = gras;
  c.beginPath();
  for (const [a, b, y] of segments) {
    c.moveTo(a, y);
    c.lineTo(b, y);
  }
  c.stroke();
}
/** La lumière d'une note : pâle quand elle est douce, pleine quand elle est forte. Son nom s'y lit encore. */
export const lumiereDeLaForce = (velocite: number): number => 0.05 + 0.5 * (velocite / 127) ** 1.5;
