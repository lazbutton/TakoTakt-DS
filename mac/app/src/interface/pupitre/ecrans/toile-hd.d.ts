/** La toile : 128 × 64 points, en courbes. */
export class Fine {
  readonly hd: true;
  sansTexte: boolean;
  /** Ce qui s'est écrit depuis le début de l'image. */
  readonly textes: readonly { readonly s: string | number }[];
  effacer(): this;
  /** À la fin de chaque image. */
  finir(): this;
}
export class ToileCanvas extends Fine {
  constructor(canvas: HTMLCanvasElement);
  readonly canvas: HTMLCanvasElement;
  /** La largeur, en points de l'écran ; la hauteur est la moitié. */
  tailler(largeur: number): this;
  photo(): HTMLCanvasElement;
}
