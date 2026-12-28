// Une toile de la taille qu'on veut, transparente : `k` points d'écran par unité du dessin ; (ox, oy) : où tombe le point
// (0, 0), en points d'écran. La grille s'y dessine : elle est plus large que les écrans de 2 sur 1.
// Portée de `ToileLibre`, dans outils/maquettes_etabli/outils.js.
import { ToileCanvas, type Trait } from '../../pupitre/ecrans/toile-hd.js';

/** La finesse de l'écran : jusqu'à 3 pixels par point, au-delà on ne voit plus rien de plus. */
export const finesse = (): number => Math.min(3, globalThis.devicePixelRatio || 1);

export class ToileLibre extends ToileCanvas {
  // Posés par la toile du Pupitre (`c`), ou ici (`s`, `ox`, `oy`) ; aucun n'a de valeur à la construction.
  declare protected c: CanvasRenderingContext2D;
  declare private coupe: boolean | undefined;
  declare private s: number | undefined;
  declare private ox: number | undefined;
  declare private oy: number | undefined;

  constructor(canvas: HTMLCanvasElement) {
    // Le premier contexte demandé l'emporte : celui-ci garde la transparence, que la toile du Pupitre n'a pas.
    canvas.getContext('2d');
    super(canvas);
  }

  /** Régler la toile : `w` × `h` points d'écran, `k` points par unité, `gras` : l'épaisseur des traits ; puis l'effacer. */
  regler(w: number, h: number, k: number, gras = 1, ox = 0, oy = 0, d = finesse()): this {
    const c = this.canvas;
    const W = Math.max(1, Math.round(w * d));
    const H = Math.max(1, Math.round(h * d));
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    this.s = k * d;
    this.ox = ox * d;
    this.oy = oy * d;
    this.effacer();
    this.gras = gras;
    return this;
  }

  protected override _effacer(): void {
    const c = this.c;
    if (!c) return;
    if (this.coupe) {
      c.restore();
      this.coupe = false;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.s ?? 1, 0, 0, this.s ?? 1, this.ox ?? 0, this.oy ?? 0);
    c.lineJoin = 'round';
  }

  protected override _cache(points: Trait): void {
    const c = this.c;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill('evenodd');
  }

  protected override _voile(k: number): void {
    const c = this.c;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = `rgba(0,0,0,${1 - k})`;
    c.fillRect(-999, -999, 3000, 3000);
  }
}
