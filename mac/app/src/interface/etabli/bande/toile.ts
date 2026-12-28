// Une toile de la taille qu'on veut, au trait des dessins du Pupitre (ToileLibre de la maquette, outils.js) : la leur
// fait toujours 128 × 64 points.
import { ToileCanvas, type Trait } from '../../pupitre/ecrans/toile-hd.js';

export class ToileLibre extends ToileCanvas {
  /** Un carré plein aux coins adoucis ; (x, y), son milieu. (toile-hd.js l'a, sa déclaration ne le dit pas.) */
  declare readonly carre: (x: number, y: number, cote: number, gris?: number) => void;
  private readonly contexte: CanvasRenderingContext2D;
  private pret = false;
  private echelle = 1;

  constructor(canvas: HTMLCanvasElement) {
    // Avant celui de ToileCanvas, qui la voudrait opaque : le premier demandé décide.
    const contexte = canvas.getContext('2d');
    super(canvas);
    if (contexte === null) throw new Error('pas de contexte 2d');
    this.contexte = contexte;
    this.pret = true;
  }

  /** « largeur », « hauteur » : en points de l'écran ; « k » : combien il en faut pour un point de dessin. */
  regler(largeur: number, hauteur: number, k: number, finesse: number): this {
    const [l, h] = [Math.max(1, Math.round(largeur * finesse)), Math.max(1, Math.round(hauteur * finesse))];
    if (this.canvas.width !== l) this.canvas.width = l;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.echelle = k * finesse;
    this.effacer();
    this.gras = 1;
    return this;
  }

  protected override _effacer(): void {
    if (!this.pret) return;
    const c = this.contexte;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.echelle, 0, 0, this.echelle, 0, 0);
    c.lineJoin = 'round';
  }
  protected override _cache(points: Trait): void {
    const c = this.contexte;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill('evenodd');
  }
}
