// La toile du Mac : celle de l'iPhone (../bras/toile.ts), mêmes traits, mêmes lettres, découpée en rectangles au lieu de
// bandes. Une zone se dessine dans ses unités à elle, son coin en (0, 0) : une pièce de l'iPhone, qui compte de 0 à 256,
// se pose donc telle quelle dans le panneau de droite.
import { Toile } from '../bras/toile';
import type { Boite } from './place';

export type { Teinte } from '../bras/toile';

/** Ce qu'une zone peut dépasser de sa boîte : à gauche, en haut, à droite, en bas, en unités. */
export type Air = readonly [number, number, number, number];

export class ToileDuMac extends Toile {
  /** Ce qui se trace ensuite compte de là, en unités de la fenêtre. */
  compterDe(x: number, y: number): void {
    this.rendre();
    this.x = x;
    this.y = y;
  }
  /** Rien de ce que « faire » trace ne sort de cette boîte et de son air ; elle repart noire. */
  zone(b: Boite, [g, h, d, z]: Air, faire: () => void): void {
    const { c, k } = this;
    this.rendre();
    // Au pixel près : deux zones voisines ne laissent ni trait clair ni trait gris entre elles.
    const [x0, y0] = [Math.round((b.x - g) * k), Math.round((b.y - h) * k)];
    const [x1, y1] = [Math.round((b.x + b.l + d) * k), Math.round((b.y + b.h + z) * k)];
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(x0, y0, x1 - x0, y1 - y0);
    c.clip();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    try {
      faire();
    } finally {
      this.compterDe(0, 0);
      c.restore();
    }
  }
}
