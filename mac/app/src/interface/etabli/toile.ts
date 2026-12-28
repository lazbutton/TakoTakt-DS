// De quoi dessiner sur l'établi, au même trait que les dessins du Pupitre : la toile d'un grand écran, une toile de la
// taille qu'on veut, un mot, un dessin réduit à son objet. Recopié de la maquette (outils/maquettes_etabli/outils.js),
// en TypeScript ; les toiles et les lettres sont celles de l'app (../pupitre/ecrans/), telles quelles.
import { Fine, ToileCanvas, type Trait } from '../pupitre/ecrans/toile-hd.js';
import type { Ecran, Etat } from '../pupitre/ecrans/tous.js';
import { fin, largeurFin, largeurPetit, petit } from './lettres';

/** Un gris des dessins, de 0 (noir) à 15 (blanc) : 15, ce qu'on a choisi ; 7 ou 8, ce qu'on peut choisir. */
export type Gris = number;

/** Les pixels par point, trois au plus : au-delà, on ne voit plus la différence et on la paie. */
export const finesse = (): number => Math.min(3, globalThis.devicePixelRatio || 1);

/** Un mot écrit par un dessin : où il est sur la dalle, en points. La toile les retient à chaque image. */
export interface MotEcrit {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  readonly s: string;
}
/** Ce que les toiles ont et que leurs types ne disent pas : c'est du JavaScript, on y entre par cette porte. */
interface Dedans {
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D | null;
  s?: number;
  ox?: number;
  oy?: number;
  coupe?: boolean;
  gras: number;
  k: number;
  sansTexte: boolean;
  textes: MotEcrit[];
}
const dedans = (t: Fine): Dedans => t as unknown as Dedans;
/** Les mots que ce dessin vient d'écrire, avec leurs places. */
export const motsDe = (t: Fine): readonly MotEcrit[] => dedans(t).textes;
/** La lumière de tout ce qui se dessine ensuite : 1, entière. */
export function eclairer(t: Fine, k: number): void {
  dedans(t).k = k;
}

/**
 * Un grand écran : la toile des dessins, moins les cartouches qu'on laisse vides (la piste et le son se lisent déjà sur
 * la page). Un cartouche : un petit cadre de huit points de haut, que le dessin trace d'un seul trait.
 */
export class ToileEcran extends ToileCanvas {
  override trait(points: Trait, gris?: Parameters<Fine['trait']>[1], options?: Parameters<Fine['trait']>[2]): this {
    const [a, b, c, , e] = points;
    if (
      points.length === 5 &&
      a !== undefined &&
      b !== undefined &&
      c !== undefined &&
      e !== undefined &&
      b[0] - a[0] < 6 &&
      b[0] > a[0] &&
      c[1] - b[1] === 8 &&
      e[0] === a[0]
    )
      return this;
    return super.trait(points, gris, options);
  }
}

/** Une toile de la taille qu'on veut, transparente : « k » pixels par point ; (ox, oy) : où tombe le point (0, 0). */
export class ToileLibre extends ToileCanvas {
  constructor(canvas: HTMLCanvasElement) {
    // Le premier contexte demandé décide : avec lui, la toile garde sa transparence.
    canvas.getContext('2d');
    super(canvas);
  }
  /** « l » et « h » : la taille à l'écran, en points de la page. */
  regler(l: number, h: number, k: number, gras = 1, ox = 0, oy = 0, d = finesse()): this {
    const moi = dedans(this);
    const c = moi.canvas;
    const [L, H] = [Math.max(1, Math.round(l * d)), Math.max(1, Math.round(h * d))];
    if (c.width !== L || c.height !== H) {
      c.width = L;
      c.height = H;
    }
    c.style.width = `${l}px`;
    c.style.height = `${h}px`;
    Object.assign(moi, { s: k * d, ox: ox * d, oy: oy * d });
    this.effacer();
    moi.gras = gras;
    return this;
  }
  protected override _effacer(): void {
    const moi = dedans(this);
    const c = moi.c;
    if (!c) return;
    if (moi.coupe === true) {
      c.restore();
      moi.coupe = false;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, moi.canvas.width, moi.canvas.height);
    c.setTransform(moi.s ?? 1, 0, 0, moi.s ?? 1, moi.ox ?? 0, moi.oy ?? 0);
    c.lineJoin = 'round';
  }
  protected override _cache(points: Trait): void {
    const c = dedans(this).c;
    if (!c) return;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill('evenodd');
  }
  protected override _voile(k: number): void {
    const c = dedans(this).c;
    if (!c) return;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = `rgba(0,0,0,${1 - k})`;
    c.fillRect(-999, -999, 3000, 3000);
  }
  /** Le pinceau, pour ce que les gestes de la toile ne savent pas faire (couper autour d'une zone). */
  get pinceau(): CanvasRenderingContext2D | null {
    return dedans(this).c;
  }
}

/** Une toile qui ne dessine rien : elle retient jusqu'où va le trait, dans la zone qu'on regarde. */
class Mesure extends Fine {
  boite: [number, number, number, number] | null = null;
  constructor(private readonly zone: Zone) {
    super();
  }
  protected override _ligne(points: Trait): void {
    for (const [x, y] of points) this.voir(x, y);
  }
  protected override _grain(x: number, y: number): void {
    this.voir(x, y);
  }
  protected override _pave(x: number, y: number, l: number, h: number): void {
    this.voir(x, y);
    this.voir(x + l, y + h);
  }
  protected override _cache(): void {}
  protected override _voile(): void {}
  protected override _fenetre(): void {}
  private voir(x: number, y: number): void {
    const [a, b, c, d] = this.zone;
    if (x < a || x > c || y < b || y > d) return;
    const q = (this.boite ??= [c, d, a, b]);
    q[0] = Math.min(q[0], x);
    q[1] = Math.min(q[1], y);
    q[2] = Math.max(q[2], x);
    q[3] = Math.max(q[3], y);
  }
}

/** Une part de la dalle, en points : [gauche, haut, droite, bas]. */
export type Zone = readonly [number, number, number, number];
const TOUTE: Zone = [0, 0, 128, 64];
/** L'objet de chaque écran, sans ses mots : où il est sur la dalle. Un dessin qui n'y est pas se montre entier. */
const ZONES: Readonly<Record<string, Zone>> = {
  ciel: [9, 11, 118, 45],
  spirographe: [66, 0, 127, 44],
  iris: [38, 0, 91, 52],
  montagnes: [12, 22, 118, 62.5],
  bateau: [6, 8, 74, 49],
  lampions: [0, 14, 127, 47],
  verres: [5, 24, 123, 54],
  goutte: [78, 0, 116, 44],
  ciseaux: [0, 2, 127, 46],
  parapluie: [4, 0, 124, 42],
};
export const zoneDe = (ecran: string): Zone => ZONES[ecran] ?? TOUTE;

export interface OptionsDIcone {
  readonly zone?: Zone;
  /** Sa lumière : 1, allumée ; 0,55, éteinte. */
  readonly lueur?: number;
  readonly epais?: number;
  /** Son temps ; sans lui, celui de sa fiche. */
  readonly t?: number;
  readonly kMax?: number;
}
const toiles = new WeakMap<HTMLCanvasElement, ToileLibre>();
const toileDe = (canvas: HTMLCanvasElement): ToileLibre => {
  let t = toiles.get(canvas);
  if (t === undefined) toiles.set(canvas, (t = new ToileLibre(canvas)));
  return t;
};

/** Un dessin réduit à son objet, à la taille qu'on veut : l'image d'une piste ou d'un onglet, qui dit déjà où en est le
 * réglage. « etat » : ce que le dessin lit, par-dessus sa fiche. */
export function icone(
  canvas: HTMLCanvasElement,
  dessin: Ecran,
  etat: Readonly<Record<string, unknown>>,
  w: number,
  h: number,
  { zone = TOUTE, lueur = 1, epais = 1.5, t, kMax = 9 }: OptionsDIcone = {},
): void {
  const e = { actif: -1, ...dessin.FICHE.repos, ...etat } as Etat;
  const t0 = t ?? dessin.FICHE.repos.t ?? 0;
  const m = new Mesure(zone);
  m.sansTexte = true;
  dessin.dessiner(m, e, t0);
  m.finir();
  const [a, b, c, d] = m.boite ?? zone;
  const [l, H] = [Math.max(6, c - a), Math.max(6, d - b)];
  const k = Math.min((w - 4) / l, (h - 4) / H, kMax);
  const T = toileDe(canvas);
  T.regler(w, h, k, epais / (0.8 * k), (w - l * k) / 2 - a * k, (h - H * k) / 2 - b * k);
  T.sansTexte = true;
  eclairer(T, lueur);
  const C = T.pinceau;
  if (C === null) return;
  C.save();
  C.beginPath();
  C.rect(zone[0], zone[1] - 0.5, zone[2] - zone[0], zone[3] - zone[1] + 1);
  C.clip();
  try {
    dessin.dessiner(T, e, t0);
    T.finir();
  } catch (x) {
    console.error(x);
  }
  C.restore();
}

export interface OptionsDeMot {
  /** 0 : en petites capitales ; sinon le rayon des grandes lettres. */
  readonly r?: number;
  /** Pixels de la page par point du dessin. */
  readonly k?: number;
  readonly gris?: Gris;
  /** Un mot dans un cadre se touche ; en pointillé : c'est l'app qui propose. */
  readonly cadre?: boolean;
  readonly tirets?: boolean;
}
/** La taille d'un mot dessiné, en points de la page. */
export function tailleDuMot(s: string, { r = 0, k = 2.4, cadre = false }: OptionsDeMot = {}): [number, number] {
  const [L, H] = [r ? largeurFin(s, r) : largeurPetit(s), r ? 4 * r + 1 : 5];
  const [m, v] = cadre ? [4, 3] : [1, 1];
  return [(L + 2 * m) * k, (H + 2 * v) * k];
}
/** Un mot dessiné, au trait des écrans. Les dessins écrivent en capitales : « s » peut être écrit comme on veut. */
export function mot(canvas: HTMLCanvasElement, s: string, o: OptionsDeMot = {}): void {
  const { r = 0, k = 2.4, gris = 15, cadre = false, tirets = false } = o;
  const [L, H] = [r ? largeurFin(s, r) : largeurPetit(s), r ? 4 * r + 1 : 5];
  const [m, v] = cadre ? [4, 3] : [1, 1];
  const [w, h] = [L + 2 * m, H + 2 * v];
  const T = toileDe(canvas);
  T.regler(w * k, h * k, k, r ? 1 : 0.94);
  if (r) fin(T, m, v, s, r, gris);
  else petit(T, m, v, s, gris);
  if (cadre)
    T.trait(
      [
        [0.4, 0.4],
        [w - 1.4, 0.4],
        [w - 1.4, h - 1.4],
        [0.4, h - 1.4],
        [0.4, 0.4],
      ],
      gris * 0.85,
      tirets ? { tirets: [1.6, 1.6] } : {},
    );
  T.finir();
}
/** Une toile libre sur ce canvas, la même à chaque fois : pour ce qui se dessine à la main (une flèche, un « + »). */
export const toileLibre = toileDe;
