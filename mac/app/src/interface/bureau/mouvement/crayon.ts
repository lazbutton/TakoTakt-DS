// Ce que les mouvements tracent à la mesure exacte de la maquette : une épaisseur en unités, une clarté, une couleur. Le
// reste passe par « trait » (../traits.ts), le crayon de toute la fenêtre.
import type { Teinte, Toile } from '../../bras/toile';
import type { Place } from './lois';

const BLANCHE: Teinte = [1, 1, 1];
/** La couleur d'un trait tout à fait clair, à cette teinte : celle que donne la toile. */
export function couleur(teinte: Teinte | null): string {
  const [r, v, b] = teinte ?? BLANCHE;
  return `rgb(${Math.round(248.6 * r)},${Math.round(251.2 * v)},${Math.round(255 * b)})`;
}
/** Le pinceau, réglé dans les unités de la zone, le temps de « faire ». */
export function peindre(E: Toile, faire: (c: CanvasRenderingContext2D) => void): void {
  const c = E.prendre(E.vue({ z: 1 }));
  faire(c);
  c.globalAlpha = 1;
  E.rendre();
}
export function suivre(c: CanvasRenderingContext2D, points: readonly Place[]): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
}
/** Un fil à angles droits, ses coudes arrondis. */
export function couder(c: CanvasRenderingContext2D, fil: readonly { x: number; y: number }[], rayon: number): void {
  c.beginPath();
  fil.forEach((p, i) => {
    const [a, b] = [fil[i - 1], fil[i + 1]];
    if (a === undefined) c.moveTo(p.x, p.y);
    else if (b === undefined) c.lineTo(p.x, p.y);
    else {
      const [d, e] = [Math.hypot(p.x - a.x, p.y - a.y), Math.hypot(b.x - p.x, b.y - p.y)];
      const r = Math.min(rayon, d / 2, e / 2);
      if (r <= 0) return;
      c.lineTo(p.x + ((a.x - p.x) * r) / d, p.y + ((a.y - p.y) * r) / d);
      c.quadraticCurveTo(p.x, p.y, p.x + ((b.x - p.x) * r) / e, p.y + ((b.y - p.y) * r) / e);
    }
  });
}
