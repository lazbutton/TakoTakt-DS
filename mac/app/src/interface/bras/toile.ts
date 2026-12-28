// La toile du téléphone debout : l'écran entier sur un seul canvas, en vecteurs. L'unité est celle de la maquette
// (outils/maquettes_bras/ecran.js) : l'écran fait 256 de large, comme celui de la DS ; `s` points par unité, `d` pixels
// par point. L'interface et les dessins du Pupitre s'y tracent du même crayon (Fine, ../pupitre/ecrans/toile-hd.js).
//
// Une « vue » pose un dessin quelque part : son coin, ses unités par point de dalle, ce qui la coupe. Le contexte n'est
// réglé qu'au premier trait de chaque vue, pas à chaque trait : c'est ce que la maquette payait le plus.
import { Fine, lumiere, type Trait } from '../pupitre/ecrans/toile-hd.js';

/** Une couleur, de 0 à 1 par composante : elle teinte un trait, dont le gris dit la lumière. */
export type Teinte = readonly [number, number, number];
/** x, y, largeur, hauteur, en unités. */
export type Boite = readonly [number, number, number, number];

const BLANCHE: Teinte = [1, 1, 1];
const borne = (x: number): number => Math.min(Math.max(x, 0), 1);
/** L'épaisseur d'un trait : un peu plus fine quand l'écran est plus fin (la même loi que ToileCanvas). */
const plume = (pixels: number): number => 1.12 - 0.32 * borne((pixels - 2) / 12);

export interface PoseDeVue {
  /** Unités par point de la dalle : 2 pour un mot, 1 pour un trait de l'interface, 1,94 pour un grand dessin. */
  readonly z: number;
  readonly x?: number;
  readonly y?: number;
  readonly coupe?: Boite | null;
  /** L'épaisseur, si ce n'est pas celle de `z`. */
  readonly gras?: number | null;
  readonly teinte?: Teinte | null;
  /** Un dessin du Pupitre : ses traits se mêlent, le plus clair l'emporte. */
  readonly mele?: boolean;
}

export class Vue extends Fine {
  private z = 2;
  private ox = 0;
  private oy = 0;
  private coupe: Boite | null = null;
  private teinte: Teinte = BLANCHE;
  private mele = false;
  private zone: readonly [number, number, number, number] | null = null;

  constructor(private readonly toile: Toile) {
    super();
  }

  poser({ z, x = 0, y = 0, coupe = null, gras = null, teinte = null, mele = false }: PoseDeVue): this {
    this.effacer();
    this.toile.rendre(this);
    this.z = z;
    this.ox = x;
    this.oy = y;
    this.coupe = coupe;
    this.teinte = teinte ?? BLANCHE;
    this.mele = mele;
    this.zone = null;
    const { k } = this.toile;
    this.gras = gras === null ? plume(z * k) : (gras * plume(2 * k)) / 1.12;
    return this;
  }
  /** Le pinceau, réglé pour cette vue. Toile.prendre ne le règle que s'il ne l'est pas déjà. */
  regler(c: CanvasRenderingContext2D): void {
    const { k, x, y } = this.toile;
    c.save();
    if (this.coupe !== null) {
      const [a, b, l, h] = this.coupe;
      c.setTransform(k, 0, 0, k, x * k, y * k);
      c.beginPath();
      c.rect(a, b, l, h);
      c.clip();
    }
    c.setTransform(k * this.z, 0, 0, k * this.z, (x + this.ox) * k, (y + this.oy) * k);
    if (this.zone !== null) {
      const [a, b, e, f] = this.zone;
      c.beginPath();
      c.rect(a, b, e - a, f - b);
      c.clip();
    }
    c.lineJoin = 'round';
    c.globalCompositeOperation = this.mele ? 'lighten' : 'source-over';
  }

  private couleur(gris: number): string {
    const l = lumiere(gris) * 255;
    const [r, g, b] = this.teinte;
    return `rgb(${Math.round(l * 0.975 * r)},${Math.round(l * 0.985 * g)},${Math.round(l * b)})`;
  }
  protected override _effacer(): void {
    // Rien : c'est la page qui efface ses bandes. (Appelée aussi par le constructeur de Fine, avant tout champ.)
  }
  protected override _fenetre(zone: readonly [number, number, number, number] | null): void {
    this.toile.rendre(this);
    this.zone = zone;
  }
  protected override _ligne(P: Trait, gris: number, epaisseur: number, tirets: readonly number[] | null): void {
    const c = this.toile.prendre(this);
    c.strokeStyle = this.couleur(gris);
    c.lineWidth = epaisseur;
    c.lineCap = tirets === null ? 'round' : 'butt';
    if (tirets !== null) {
      c.setLineDash([Math.max(0.01, tirets[0] ?? 0), tirets[1] ?? 0]);
      c.lineDashOffset = -(tirets[2] ?? 0);
    }
    c.beginPath();
    this.chemin(c, P);
    c.stroke();
    if (tirets !== null) c.setLineDash([]);
  }
  /** Une suite de points en courbe : les vrais angles restent, le reste s'arrondit. */
  private chemin(c: CanvasRenderingContext2D, P: Trait): void {
    const n = P.length - 1;
    const [x0, y0] = P[0] as readonly [number, number];
    c.moveTo(x0, y0);
    if (n === 0) {
      c.lineTo(x0 + 0.001, y0);
      return;
    }
    let [a, b] = [x0, y0];
    let [x, y] = P[1] as readonly [number, number];
    for (let i = 1; i < n; i++) {
      const [u, v] = P[i + 1] as readonly [number, number];
      const d1 = Math.hypot(x - a, y - b);
      const d2 = Math.hypot(u - x, v - y);
      const cos = d1 > 0 && d2 > 0 ? ((x - a) * (u - x) + (y - b) * (v - y)) / (d1 * d2) : 1;
      if (cos > 0.72 && d1 * this.z < 9 && d2 * this.z < 9) c.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2);
      else c.lineTo(x, y);
      [a, b, x, y] = [x, y, u, v];
    }
    c.lineTo(x, y);
    if (n > 2 && Math.abs(x0 - x) + Math.abs(y0 - y) < 0.01) c.closePath();
  }
  protected override _grain(x: number, y: number, r: number, gris: number): void {
    const c = this.toile.prendre(this);
    c.fillStyle = this.couleur(gris);
    c.beginPath();
    c.arc(x, y, r * this.gras, 0, 2 * Math.PI);
    c.fill();
  }
  protected override _pave(x: number, y: number, l: number, h: number, r: number, gris: number): void {
    const c = this.toile.prendre(this);
    c.fillStyle = this.couleur(gris);
    c.beginPath();
    c.roundRect(x, y, l, h, Math.min(r, l / 2, h / 2));
    c.fill();
  }
  protected override _cache(P: Trait): void {
    this.noircir('#000', (c) => {
      c.beginPath();
      P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill('evenodd');
    });
  }
  protected override _voile(k: number): void {
    this.noircir(`rgba(0,0,0,${1 - k})`, (c) => c.fillRect(-1, -1, 130, 66));
  }
  private noircir(noir: string, faire: (c: CanvasRenderingContext2D) => void): void {
    const c = this.toile.prendre(this);
    const avant = c.globalCompositeOperation;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = noir;
    faire(c);
    c.globalCompositeOperation = avant;
  }
}

export class Toile {
  /** Où tombe le coin de l'écran, en unités ; points par unité ; pixels par point ; pixels par unité. */
  x = 0;
  y = 0;
  s = 1;
  d = 1;
  k = 1;
  /** Combien de cadres se sont tracés depuis le début de l'image : il n'y en a qu'un par écran, un essai le vérifie. */
  cadres = 0;
  readonly c: CanvasRenderingContext2D;
  private readonly crayon: Vue;
  private readonly dalle: Vue;
  private tenue: Vue | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d', { alpha: false });
    if (c === null) throw new Error('pas de contexte 2D');
    this.c = c;
    this.crayon = new Vue(this);
    this.dalle = new Vue(this);
  }

  /** `l` × `h` points ; (x, y) : la place du coin de l'écran, en unités. Rend vrai si l'image s'est perdue. */
  regler(l: number, h: number, { x, y, s }: { x: number; y: number; s: number }, d: number): boolean {
    Object.assign(this, { x, y, s, d, k: s * d });
    const { canvas } = this;
    const [L, H] = [Math.round(l * d), Math.round(h * d)];
    if (canvas.width === L && canvas.height === H) return false;
    canvas.width = L;
    canvas.height = H;
    return true;
  }

  /** Une vue pour l'interface : un mot, un trait. La suivante la remplace, elle s'emploie donc tout de suite. */
  vue(pose: PoseDeVue): Vue {
    return this.crayon.poser(pose);
  }
  /** Une vue pour un dessin du Pupitre, qui en prend le temps qu'il veut. */
  vueDeDessin(pose: PoseDeVue): Vue {
    return this.dalle.poser({ ...pose, mele: true });
  }

  /** Le contexte, réglé pour cette vue. */
  prendre(v: Vue): CanvasRenderingContext2D {
    if (this.tenue !== v) {
      this.rendre();
      v.regler(this.c);
      this.tenue = v;
    }
    return this.c;
  }
  /** Rend le contexte à la page ; « v » : seulement si c'est cette vue qui le tient. */
  rendre(v: Vue | null = this.tenue): void {
    if (this.tenue === null || this.tenue !== v) return;
    this.c.restore();
    this.tenue = null;
  }

  /** Une bande de l'écran, d'un bord à l'autre, en unités : rien de ce qu'on y trace n'en sort, et elle repart noire. */
  bande(y: number, h: number, faire: () => void): void {
    const { c, k } = this;
    // Au pixel près : deux bandes voisines ne laissent ni trait clair ni trait gris entre elles.
    const haut = Math.round((this.y + y) * k);
    const bas = Math.round((this.y + y + h) * k);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(0, haut, this.canvas.width, bas - haut);
    c.clip();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, haut, this.canvas.width, bas - haut);
    try {
      faire();
    } finally {
      this.rendre();
      c.restore();
    }
  }
  /** Tout en noir. */
  noircir(): void {
    const { c } = this;
    this.rendre();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
  /** Vide un rectangle, avant d'y redessiner. */
  vider(x: number, y: number, l: number, h: number): void {
    const { c, k } = this;
    this.rendre();
    c.setTransform(k, 0, 0, k, this.x * k, this.y * k);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(x, y, l, h);
  }
}
