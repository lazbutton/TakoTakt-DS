// Ce qui n'est pas un trait, posé au pixel près sur la toile : un code à lire, une image. (0, 0) est le coin de sa boîte, et
// l'on y compte en pixels de l'écran.
import type { Toile } from '../bras/toile';

export function enPixels(
  E: Toile,
  [x, y, l, h]: readonly [number, number, number, number],
  faire: (c: CanvasRenderingContext2D, l: number, h: number) => void,
): void {
  const { c, k } = E;
  E.rendre();
  c.save();
  c.setTransform(1, 0, 0, 1, Math.round((E.x + x) * k), Math.round((E.y + y) * k));
  c.globalCompositeOperation = 'source-over';
  try {
    faire(c, Math.round(l * k), Math.round(h * k));
  } finally {
    c.restore();
  }
}
