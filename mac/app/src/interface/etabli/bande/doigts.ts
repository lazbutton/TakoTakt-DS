// Les doigts posés sur la bande : ce que chacun tient, et ce qu'il lâche. Aucun écran ici, aucun son : « jouer » dit ce
// que fait une cible (une touche, un fût, une scène, une piste), et rend de quoi la lâcher.
//
// Trois règles :
//   - Un doigt ne tient qu'une cible. En glissant, il prend la suivante AVANT de lâcher la sienne : les deux notes se
//     touchent, comme sur un vrai clavier, et un son glissé glisse.
//   - Ce qu'il lâche est ce qu'il a pris : « lâcher » est gardé avec lui, donc une piste choisie entre-temps n'y change
//     rien.
//   - Quoi qu'il arrive, tout se lâche (toutLever) : la page le demande au moindre doute (Bande.svelte).

/** Ce qu'il y a sous un doigt : la cible, et la force (une vélocité, de 1 à 127) que donne sa hauteur. */
export interface Sous {
  readonly cible: number;
  readonly force: number;
}

/** Joue une cible ; rend de quoi la lâcher, ou null si elle ne se tient pas (une scène qu'on lance). */
export type Jouer = (cible: number, force: number) => (() => void) | null;

interface Doigt {
  /** null : il est posé entre deux cibles, ou en est sorti. */
  cible: number | null;
  lacher: (() => void) | null;
  /** Il passe d'une cible à l'autre. Une scène, une piste ne se jouent qu'en les touchant. */
  readonly glisse: boolean;
}

export class Doigts {
  private readonly poses = new Map<number, Doigt>();

  constructor(private readonly jouer: Jouer) {}

  poser(numero: number, sous: Sous | null, glisse = true): void {
    // Un numéro qui se repose sans s'être levé : le système a oublié de le dire.
    this.lever(numero);
    const d: Doigt = { cible: null, lacher: null, glisse };
    this.poses.set(numero, d);
    this.prendre(d, sous);
  }

  glisser(numero: number, sous: Sous | null): void {
    const d = this.poses.get(numero);
    if (d?.glisse === true && (sous?.cible ?? null) !== d.cible) this.prendre(d, sous);
  }

  lever(numero: number): void {
    const d = this.poses.get(numero);
    if (d === undefined) return;
    this.poses.delete(numero);
    d.lacher?.();
  }

  toutLever(): void {
    for (const numero of [...this.poses.keys()]) this.lever(numero);
  }

  /** Ce que tient ce doigt ; null : rien, ou il n'est pas là. */
  cibleDe(numero: number): number | null {
    return this.poses.get(numero)?.cible ?? null;
  }
  get nombre(): number {
    return this.poses.size;
  }

  private prendre(d: Doigt, sous: Sous | null): void {
    const { lacher } = d;
    d.cible = sous?.cible ?? null;
    d.lacher = null;
    try {
      if (sous !== null) d.lacher = this.jouer(sous.cible, sous.force);
    } finally {
      lacher?.();
    }
  }
}
