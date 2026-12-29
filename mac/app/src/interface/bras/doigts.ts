// Les doigts posés sur l'écran : ce que chacun tient, ce qu'il fait en bougeant, ce qu'il lâche. Sans écran ni son : la
// toile dit ce qu'il y a sous un point (une cible), le reste est ici. Autant de doigts qu'on veut, chacun à sa cible.
//
// Une cible fait une ou plusieurs de ces choses :
//   faire     un toucher : le doigt se lève sans avoir glissé ni tenu
//   long      il reste 330 ms sans bouger ; « faire » n'aura pas lieu
//   glisser   il part de plus de cinq points : un réglage. « d » : ce qu'il a fait de chemin depuis, vers la droite ou
//             vers le haut ; « v0 » : la valeur qu'avait le réglage à la pose
//   suivre    il est suivi dès la pose, point par point : une surface, un curseur, une grille qu'on peint
//   tenir     il joue : la note part à la pose et s'arrête au lever. En glissant, il prend la cible suivante AVANT de
//             lâcher la sienne, comme sur un clavier (la règle d'etabli/bande/doigts.ts)
//   lacher    appelé quand il s'en va, quoi qu'il ait fait ; « annule » : on le lui a pris (un appel, une notification),
//             ce qui n'était qu'essayé se rend au lieu de se prendre
//
// Un même geste porte un même numéro du début à la fin : le donner à atelier.regler ou à atelier.faire, et tout le geste
// ne fait qu'un « défaire ».
//
// Quoi qu'il arrive, tout se lâche (« toutLever ») : un appel, une notification, la page qui passe derrière. Ce qui
// jouait se tait, ce qu'on réglait reste où on l'a mis, et aucun toucher ne se fait.

export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Geste {
  readonly numero: number;
  /** Où est le doigt, dans les unités de la cible. */
  readonly x: number;
  readonly y: number;
}
/** Ce que fait une cible, sans sa place. */
export interface Actes {
  /** Son nom : unique à l'écran, c'est par lui que les essais la trouvent et qu'un doigt sait s'il en a changé. */
  readonly nom: string;
  readonly faire?: () => void;
  readonly long?: () => void;
  readonly valeur?: () => number;
  readonly glisser?: (d: number, v0: number, g: Geste) => void;
  readonly suivre?: (x: number, y: number, debut: boolean, numero: number) => void;
  /** « force » : de 1 à 127, plus bas sur la cible, plus fort. Rend de quoi la lâcher. */
  readonly tenir?: (force: number) => () => void;
  readonly lacher?: (annule: boolean) => void;
}
export interface Cible extends Actes {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  /** D'une unité de l'écran à celles où la cible veut son doigt ; sans rien : celles de l'écran. */
  readonly vers?: (x: number, y: number) => Point;
}

/** Tenir, en millisecondes. */
export const TENIR = 330;
/** En points : ce qu'un doigt tremble sans que ce soit un glissé ; avant de n'être plus un toucher ; la lisière d'une
 * touche, qu'il faut franchir pour en changer. */
export const SEUILS = { glisse: 5, touche: 12, lisiere: 4 } as const;

export const contient = (q: Cible, x: number, y: number, marge = 0): boolean =>
  x >= q.x - marge && x < q.x + q.l + marge && y >= q.y - marge && y < q.y + q.h + marge;
/** Celle qui est sous ce point : la dernière posée est dessus. */
export const sousLePoint = (cibles: readonly Cible[], x: number, y: number): Cible | null =>
  cibles.findLast((q) => contient(q, x, y)) ?? null;
/** Plus bas sur la touche, plus fort : la loi de la bande de l'établi et des pads du Mac. */
export const forceDe = (q: Cible, y: number): number =>
  Math.round(Math.min(Math.max(30 + (97 * (y - q.y)) / (q.h * 0.9), 1), 127));

interface Doigt {
  q: Cible;
  /** D'où l'on compte : la pose, puis le point où il s'est mis à glisser. */
  x: number;
  y: number;
  numero: number | null;
  readonly v0: number;
  glisse: boolean;
  long: boolean;
  attente: unknown;
  rendre: (() => void) | null;
}

export interface Autour {
  trouver(x: number, y: number): Cible | null;
  nouveauGeste(): number;
  /** Points par unité : les seuils sont en points. */
  echelle(): number;
  /** Une note est jouée, un long appui est pris : le doigt le sent. */
  sentir?(): void;
  /** Un doigt n'est plus là, et sa cible l'a lâché : ce qu'il réglait peut s'écrire. */
  leve?(): void;
  /** Quelque chose a pu changer sans que rien ne le dise (l'enfoncement d'une touche). */
  bouge?(): void;
  /** Fait ce que demande une cible. Ce qu'elle vise a pu s'en aller sous un autre doigt (un bras ôté pendant qu'on tire
   * son volume) : c'est à l'écran de dire ce qui se pardonne. Rend null quand c'est le cas. */
  faire?<T>(geste: () => T): T | null;
  attendre?(faire: () => void, ms: number): unknown;
  renoncer?(attente: unknown): void;
}

export class Doigts {
  private readonly poses = new Map<number, Doigt>();

  constructor(private readonly autour: Autour) {}

  get nombre(): number {
    return this.poses.size;
  }
  /** Le doigt de ce geste est-il encore posé ? */
  tientLeGeste(numero: number): boolean {
    return [...this.poses.values()].some((d) => d.numero === numero);
  }
  /** Les noms de ce qu'on tient. */
  get tenues(): string[] {
    return [...this.poses.values()].map((d) => d.q.nom);
  }

  poser(id: number, x: number, y: number): void {
    // Un numéro qui se repose sans s'être levé : le système a oublié de le dire.
    this.lever(id, true);
    const q = this.autour.trouver(x, y);
    if (q === null) return;
    const v0 = this.faire(() => q.valeur?.()) ?? 0;
    const d: Doigt = { q, x, y, numero: null, v0, glisse: false, long: false, attente: null, rendre: null };
    this.poses.set(id, d);
    if (q.tenir !== undefined) {
      const { tenir } = q;
      d.rendre = this.faire(() => tenir(forceDe(q, y)));
      this.autour.sentir?.();
    } else if (q.suivre !== undefined) this.suivre(d, x, y, true);
    else if (q.long !== undefined) {
      const attendre = this.autour.attendre ?? ((f, ms) => setTimeout(f, ms));
      d.attente = attendre(() => {
        d.attente = null;
        if (this.poses.get(id) !== d || d.glisse) return;
        d.long = true;
        this.autour.sentir?.();
        this.faire(() => q.long?.());
        this.autour.bouge?.();
      }, TENIR);
    }
    this.autour.bouge?.();
  }

  bouger(id: number, x: number, y: number): void {
    const d = this.poses.get(id);
    if (d === undefined) return;
    const { q } = d;
    if (q.tenir !== undefined) return this.changer(d, x, y);
    if (q.suivre !== undefined) return this.suivre(d, x, y, false);
    const loin = Math.hypot(x - d.x, y - d.y) * this.autour.echelle();
    if (q.glisser === undefined || d.long) {
      // Parti trop loin pour un toucher : il ne fera rien.
      if (loin > SEUILS.touche && !d.long && !d.glisse) {
        d.glisse = true;
        this.renoncer(d);
      }
      return;
    }
    if (!d.glisse) {
      if (loin < SEUILS.glisse) return;
      d.glisse = true;
      this.renoncer(d);
      // Le réglage part d'où il était : les cinq points du seuil ne le font pas sauter.
      const k = SEUILS.glisse / loin;
      d.x += (x - d.x) * k;
      d.y += (y - d.y) * k;
    }
    const [a, b] = [this.dans(q, x, y), this.dans(q, d.x, d.y)];
    const { glisser } = q;
    this.faire(() => glisser(a.x - b.x - (a.y - b.y), d.v0, { numero: this.numero(d), x: a.x, y: a.y }));
  }

  /** « annule » : le doigt n'a pas été levé, on le lui a pris ; rien ne se fait, tout se lâche. */
  lever(id: number, annule = false): void {
    const d = this.poses.get(id);
    if (d === undefined) return;
    this.poses.delete(id);
    this.renoncer(d);
    try {
      d.rendre?.();
      if (!annule && !d.glisse && !d.long) this.faire(() => d.q.faire?.());
    } finally {
      this.faire(() => d.q.lacher?.(annule));
      this.faire(() => this.autour.leve?.());
      this.autour.bouge?.();
    }
  }
  toutLever(): void {
    for (const id of [...this.poses.keys()]) this.lever(id, true);
  }

  // --- Dedans ------------------------------------------------------------------------------------------------

  private faire<T>(geste: () => T): T | null {
    return this.autour.faire === undefined ? geste() : this.autour.faire(geste);
  }
  private changer(d: Doigt, x: number, y: number): void {
    const la = this.autour.trouver(x, y);
    if (la?.tenir === undefined || la.nom === d.q.nom) return;
    // Il quitte sa touche quand il en est franchement sorti, ou quand il est franchement entré dans celle posée dessus
    // (une noire sur sa blanche) : un doigt posé sur un bord ne tremble pas entre deux notes.
    const lisiere = SEUILS.lisiere / this.autour.echelle();
    const sorti = !contient(d.q, x, y, lisiere);
    const entre = contient(d.q, x, y) && contient(la, x, y, -lisiere);
    if (!sorti && !entre) return;
    const { rendre } = d;
    const { tenir } = la;
    d.q = la;
    d.rendre = null;
    try {
      d.rendre = this.faire(() => tenir(forceDe(la, y)));
      this.autour.sentir?.();
    } finally {
      rendre?.();
      this.autour.bouge?.();
    }
  }
  private suivre(d: Doigt, x: number, y: number, debut: boolean): void {
    const p = this.dans(d.q, x, y);
    this.faire(() => d.q.suivre?.(p.x, p.y, debut, this.numero(d)));
  }
  private dans(q: Cible, x: number, y: number): Point {
    return q.vers === undefined ? { x, y } : q.vers(x, y);
  }
  private numero(d: Doigt): number {
    return (d.numero ??= this.autour.nouveauGeste());
  }
  private renoncer(d: Doigt): void {
    if (d.attente === null) return;
    const renoncer = this.autour.renoncer ?? ((a) => clearTimeout(a as ReturnType<typeof setTimeout>));
    renoncer(d.attente);
    d.attente = null;
  }
}
