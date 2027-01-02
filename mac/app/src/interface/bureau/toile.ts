// La toile du Mac : celle de l'iPhone (../bras/toile.ts), mêmes traits, mêmes lettres, découpée en rectangles au lieu de
// bandes. Une zone se dessine dans ses unités à elle, son coin en (0, 0) : une pièce de l'iPhone, qui compte de 0 à 256,
// se pose donc telle quelle dans le panneau de droite.
import { Toile } from '../bras/toile';
import type { Boite } from './place';

export type { Teinte } from '../bras/toile';

/** Ce qu'une zone peut dépasser de sa boîte : à gauche, en haut, à droite, en bas, en unités. */
export type Air = readonly [number, number, number, number];

export class ToileDuMac extends Toile {
  /** Celle qui passe par-dessus : elle part transparente, et laisse voir ce qu'elle ne couvre pas. */
  static parDessus(canvas: HTMLCanvasElement): ToileDuMac {
    // Le premier contexte demandé décide : celui que demande Toile, opaque, n'est plus que celui-ci.
    canvas.getContext('2d');
    return new ToileDuMac(canvas, true);
  }
  constructor(
    canvas: HTMLCanvasElement,
    private readonly claire = false,
  ) {
    super(canvas);
  }
  /** Ce qui se trace ensuite compte de là, en unités de la fenêtre. */
  compterDe(x: number, y: number): void {
    this.rendre();
    this.x = x;
    this.y = y;
  }
  /** Une boîte et son air, au pixel près : deux zones voisines ne laissent ni trait clair ni trait gris entre elles. */
  private pixels(b: Boite, [g, h, d, z]: Air): [number, number, number, number] {
    const { k } = this;
    const [x0, y0] = [Math.round((b.x - g) * k), Math.round((b.y - h) * k)];
    return [x0, y0, Math.round((b.x + b.l + d) * k) - x0, Math.round((b.y + b.h + z) * k) - y0];
  }
  /** Ôte tout ce qu'il y a là. Par-dessus, les zones se recouvrent : on les gomme toutes avant d'en redessiner une. */
  gommer(b: Boite, air: Air): void {
    const { c } = this;
    this.rendre();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(...this.pixels(b, air));
  }
  override noircir(): void {
    if (!this.claire) return super.noircir();
    this.rendre();
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  /** Rien de ce que « faire » trace ne sort de cette boîte et de son air ; elle repart noire, sauf par-dessus. */
  zone(b: Boite, air: Air, faire: () => void): void {
    const { c } = this;
    this.rendre();
    const ici = this.pixels(b, air);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(...ici);
    c.clip();
    c.globalCompositeOperation = 'source-over';
    if (!this.claire) {
      c.fillStyle = '#000';
      c.fillRect(...ici);
    }
    try {
      faire();
    } finally {
      this.compterDe(0, 0);
      c.restore();
    }
  }
}
