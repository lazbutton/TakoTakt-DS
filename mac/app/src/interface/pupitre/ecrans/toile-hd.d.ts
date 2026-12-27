/** Un trait : une suite de points. */
export type Trait = readonly (readonly [number, number])[];
/** Un gris de 0 à 15, en lumière de 0 à 1. */
export const lumiere: (gris: number) => number;

/** La toile : 128 × 64 points, en courbes. */
export class Fine {
  readonly hd: true;
  sansTexte: boolean;
  /** Ce qui s'est écrit depuis le début de l'image. */
  readonly textes: readonly { readonly s: string | number }[];
  /** De combien les traits s'épaississent, et ce que vaut leur lumière : 1, tout entière. */
  protected gras: number;
  protected k: number;
  effacer(): this;
  /** À la fin de chaque image. */
  finir(): this;
  fenetre(x0?: number, y0?: number, x1?: number, y1?: number): this;
  trait(
    points: Trait,
    gris?: number | ((s: number, x: number, y: number) => number),
    options?: { readonly e?: number; readonly a?: number; readonly tirets?: readonly number[] | null },
  ): this;
  rond(
    x: number,
    y: number,
    r: number,
    gris?: number | ((s: number, x: number, y: number) => number),
    options?: { readonly e?: number; readonly a?: number; readonly tirets?: readonly number[] | null },
  ): this;
  cacher(points: Trait): this;
  /** Du noir de part et d'autre d'une ligne. */
  ourler(points: Trait, large?: number): this;
  /** Ce qui est clair est un peu plus épais. */
  protected epaisseur(gris: number, e?: number): number;
  // Ce que chaque toile fait à sa façon ; les places sont en points de la dalle.
  protected _vider(): void;
  protected _effacer?(): void;
  protected _fenetre(zone: readonly [number, number, number, number] | null): void;
  protected _ligne(points: Trait, gris: number, epaisseur: number, tirets: readonly number[] | null): void;
  protected _grain(x: number, y: number, r: number, gris: number): void;
  protected _pave(x: number, y: number, l: number, h: number, r: number, gris: number): void;
  protected _cache(points: Trait): void;
  protected _voile(k: number): void;
}
export class ToileCanvas extends Fine {
  constructor(canvas: HTMLCanvasElement);
  readonly canvas: HTMLCanvasElement;
  /** La largeur, en points de l'écran ; la hauteur est la moitié. */
  tailler(largeur: number): this;
  photo(): HTMLCanvasElement;
}
