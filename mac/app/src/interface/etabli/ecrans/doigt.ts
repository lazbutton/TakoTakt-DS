// Ce qu'un doigt fait sur une toile libre : où il tombe, dans les unités du dessin, puis s'il a tapé ou tiré. Sans écran :
// c'est la loi que `BriqueLibre.svelte` mène avec les évènements du pointeur. Porté de `brique()` de
// outils/maquettes_etabli/page.js.

/** Le rectangle d'une toile à l'écran. */
export interface Rectangle {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Le point touché, dans les unités d'un dessin de `L` × `H` unités posé sur la toile. */
export function pointDe(toile: Rectangle, L: number, H: number, x: number, y: number): [number, number] {
  return [((x - toile.left) / toile.width) * L, ((y - toile.top) / toile.height) * H];
}

/** Ce qu'un dessin fait d'un doigt, une fois qu'il en veut : chacun des trois est à lui. */
export interface Geste {
  /** Il glisse : (x, y) le point du dessin ; (dx, dy) depuis la dernière fois, (tx, ty) depuis l'appui, en points d'écran. */
  bouge?(x: number, y: number, dx: number, dy: number, tx: number, ty: number): void;
  /** Il se lève, tapé ou non. */
  fin?(): void;
  /** Il s'est levé sans avoir glissé ; `deux` : le second toucher d'affilée. */
  tape?(deux: boolean): void;
}

/** De combien un doigt bouge avant de tirer, en points d'écran ; et entre deux touchers d'un « deux fois », en secondes. */
const SEUIL = 5;
const DEUX = 0.35;

/** Un geste à la fois, comme un doigt : on l'ouvre à l'appui, on le mène, on le ferme. */
export class Suivi {
  #geste: Geste | null = null;
  #pointeur = -1;
  #x0 = 0;
  #y0 = 0;
  #xa = 0;
  #ya = 0;
  #loin = false;
  #dernier = -Infinity;

  /** Un geste est-il en cours ? */
  get pris(): boolean {
    return this.#geste !== null;
  }

  /** L'appui d'un pointeur en (px, py) ; `geste` : ce que le dessin en veut. Rend vrai s'il est pris. */
  appuyer(pointeur: number, px: number, py: number, geste: () => Geste | null): boolean {
    if (this.#geste !== null) return false;
    const g = geste();
    if (g === null) return false;
    this.#geste = g;
    this.#pointeur = pointeur;
    this.#x0 = this.#xa = px;
    this.#y0 = this.#ya = py;
    this.#loin = false;
    return true;
  }

  glisser(pointeur: number, px: number, py: number, point: () => [number, number]): void {
    if (this.#geste === null || pointeur !== this.#pointeur) return;
    const tx = px - this.#x0;
    const ty = py - this.#y0;
    if (!this.#loin && Math.hypot(tx, ty) < SEUIL) return;
    this.#loin = true;
    const [x, y] = point();
    this.#geste.bouge?.(x, y, px - this.#xa, py - this.#ya, tx, ty);
    this.#xa = px;
    this.#ya = py;
  }

  /** Le pointeur se lève (`annule` : le système l'a repris) ; `maintenant`, en secondes. */
  lever(pointeur: number, annule: boolean, maintenant: number): void {
    if (this.#geste === null || pointeur !== this.#pointeur) return;
    const g = this.#geste;
    this.#geste = null;
    g.fin?.();
    if (this.#loin || annule) return;
    g.tape?.(maintenant - this.#dernier < DEUX);
    this.#dernier = maintenant;
  }
}
