// La souris : ce qu'elle tient, ce qu'elle fait en bougeant, ce qu'elle lâche. Sans écran ni son : la toile dit ce qu'il y
// a sous un point (une cible), le reste est ici. Les gestes sont ceux de la maquette (outils/maquettes_bureau/, souris.js).
//
// Une cible fait une ou plusieurs de ces choses :
//   faire      un clic : le bouton se lève sans avoir tiré
//   double     un second clic au même endroit, à la place du « faire » du second ; d'un réglage, il le remet
//   droit      le bouton droit (ou ⌃ clic) ; sans rien, « long » : ce que fait un doigt qui reste, sur l'iPhone. Dans la
//              fenêtre, il ouvre le menu (aide/menus.ts), dont c'est la première ligne ; M et S gardent le leur, direct
//   prendre    dès l'appui, avant tout le reste : choisir ce qu'on va tirer
//   glisser    tirer, passé trois points : un réglage. « d » : le chemin depuis, en unités, vers la droite ou vers le
//              haut ; « v0 » : ce que valait « valeur » à l'appui. ⇧ : dix fois plus fin, même en route
//   suivre     suivie dès l'appui, point par point : une grille qu'on peint, un pavé, un fader
//   tenir      elle joue : la note part à l'appui et s'arrête au lever. En glissant, elle prend la cible suivante AVANT de
//              lâcher la sienne, comme sur un clavier
//   taper      Entrée, tant que son réglage est encadré : un champ où taper sa valeur (taper.ts)
//   molette    la molette : « true », elle règle comme « glisser » ; une fonction, elle reçoit des crans, et sur chaque axe ce
//              qu'elle a tourné depuis la fois d'avant (g.dx, g.dy, en crans aussi ; g.sens, le plus grand des deux). Sans
//              rien, elle ne fait rien : une page qu'on fait défiler ne dérègle pas ce qu'elle survole
//   menu       ce que dit le clic droit : des mots, et ce que chacun fait. Sans lui, le menu se fait de tout ce qui précède
//   lacher     appelée quand elle s'en va, quoi qu'elle ait fait ; « annule » : on la lui a prise
//
// Un même geste porte un même numéro du début à la fin (g.numero) : le donner à atelier.regler ou à atelier.faire, et tout
// le geste ne fait qu'un « défaire ». Les crans de molette qui se suivent aussi.
//
// Quoi qu'il arrive, tout se lâche (« toutLacher ») : la souris sortie de la fenêtre, l'app passée derrière. Ce qui jouait
// se tait, ce qu'on réglait reste où on l'a mis, et aucun clic ne se fait.
//
// Une cible de l'iPhone (../bras/doigts.ts) convient telle quelle : mêmes noms, mêmes arguments, un de plus au bout.

export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Touches {
  readonly maj: boolean;
  /** ⌥ */
  readonly alt: boolean;
  /** ⌘ */
  readonly cmd: boolean;
}
export const SANS_TOUCHE: Touches = { maj: false, alt: false, cmd: false };
export interface Geste extends Touches, Point {
  readonly numero: number;
  /** Le chemin depuis l'appui, en unités : vers la droite, vers le bas. ⇧ le raccourcit, comme « d ». */
  readonly dx: number;
  readonly dy: number;
  /** Par où il est parti, une fois pour toutes ; null : il n'a pas encore tiré. */
  readonly sens: 'x' | 'y' | null;
}
export interface LigneDeMenu {
  readonly mot: string;
  readonly touche?: string;
  readonly faire: () => void;
}
/** Ce que fait une cible, sans sa place. */
export interface Actes {
  /** Son nom : unique à l'écran, c'est par lui que les essais la trouvent. */
  readonly nom: string;
  readonly faire?: (g: Geste) => void;
  readonly double?: (g: Geste) => void;
  readonly droit?: (g: Geste) => void;
  readonly long?: () => void;
  readonly prendre?: (g: Geste) => void;
  readonly valeur?: () => number;
  readonly glisser?: (d: number, v0: number, g: Geste) => void;
  readonly suivre?: (x: number, y: number, debut: boolean, numero: number, g: Geste) => void;
  /** « force » : de 1 à 127, plus bas sur la cible, plus fort. Rend de quoi la lâcher. */
  readonly tenir?: (force: number) => () => void;
  readonly molette?: true | ((crans: number, g: Geste) => void);
  readonly taper?: () => void;
  readonly lacher?: (annule: boolean) => void;
  /** Des fichiers du Finder au-dessus d'elle : où, et combien ; null : ils s'en vont. Puis lâchés là. */
  readonly viser?: (p: Point | null, combien: number) => void;
  readonly deposer?: (fichiers: readonly File[], p: Point) => void;
  /** Ce que dit le clic droit, sa première ligne d'abord ; « touche » : son raccourci, tel qu'on le lit. « g » : où, dans ses
   * unités. Une cible qui ne sait que cela (« ··· ») l'ouvre aussi d'un simple clic. */
  readonly menu?: (g: Geste) => readonly LigneDeMenu[];
  /** La forme de la souris dessus ; sans rien : la main sur ce qui se clique, ↕ sur ce qui se tire. */
  readonly curseur?: string;
  /** Sans cela, un filet gris dit qu'elle se touche, quand on passe dessus. */
  readonly nue?: boolean;
}
export interface Cible extends Actes, Boite {
  /** D'une unité de la fenêtre à celles où la cible veut son point. */
  readonly vers?: (x: number, y: number) => Point;
}
interface Boite extends Point {
  readonly l: number;
  readonly h: number;
}

/** En points : ce qu'il faut tirer ; ce qu'un clic peut trembler quand la cible ne se tire pas ; entre deux clics ; la
 * lisière d'une touche, qu'il faut franchir pour en changer. */
export const SEUILS = { tire: 3, clic: 8, double: 6, lisiere: 3 } as const;
/** En millisecondes : entre les deux appuis d'un double clic ; entre deux crans d'un même geste de molette. */
export const DELAIS = { double: 420, molette: 500 } as const;
/** ⇧ */
export const FIN = 0.1;
/** De la molette aux unités qu'elle vaut en tirant ; à un cran, pour qui les compte. */
const [UNITE, CRAN] = [0.2, 30];

export const contient = (q: Boite, x: number, y: number, marge = 0): boolean =>
  x >= q.x - marge && x < q.x + q.l + marge && y >= q.y - marge && y < q.y + q.h + marge;
/** Celle qui est sous ce point : la dernière posée est dessus. */
export const sousLePoint = (cibles: readonly Cible[], x: number, y: number): Cible | null =>
  cibles.findLast((q) => contient(q, x, y)) ?? null;
/** La loi des touches de l'iPhone et des pads du Mac. */
export const forceDe = (q: Cible, y: number): number =>
  Math.round(Math.min(Math.max(30 + (97 * (y - q.y)) / (q.h * 0.9), 1), 127));
export const curseurDe = (q: Cible | null): string => {
  if (q === null) return 'default';
  if (q.curseur !== undefined) return q.curseur;
  if (q.faire !== undefined || q.tenir !== undefined || q.suivre !== undefined || neSaitQueSonMenu(q)) return 'pointer';
  return q.glisser === undefined ? 'default' : 'ns-resize';
};

const neSaitQueSonMenu = (q: Cible): boolean =>
  q.menu !== undefined && [q.faire, q.glisser, q.suivre, q.tenir, q.prendre].every((x) => x === undefined);

interface Tenue {
  q: Cible;
  /** L'appui, et le dernier point vu. */
  readonly x: number;
  readonly y: number;
  vu: Point;
  /** Le chemin compté, ⇧ compris, depuis qu'elle tire. */
  dx: number;
  dy: number;
  sens: 'x' | 'y' | null;
  numero: number | null;
  readonly v0: number;
  readonly second: boolean;
  tire: boolean;
  touches: Touches;
  rendre: (() => void) | null;
}
interface Roule {
  readonly nom: string;
  readonly v0: number;
  readonly numero: number;
  d: number;
  t: number;
  /** Ce qu'elle a tourné de côté, et vers le haut, depuis la dernière fois qu'on l'a dit ; en crans. */
  dx: number;
  dy: number;
}

export interface Autour {
  trouver(x: number, y: number): Cible | null;
  nouveauGeste(): number;
  /** Points par unité : les seuils sont en points. */
  echelle(): number;
  /** Quelque chose a pu changer sans que rien ne le dise. « molette » : elle vient de tourner. */
  bouge?(molette?: boolean): void;
  /** On agit sur « q » (null : sur rien) : un appui, un cran de molette. Avant tout le reste. */
  agir?(q: Cible | null): void;
  /** Le bouton droit sur « q », en « ou » : rend vrai si un menu s'en charge ; sinon elle fait le sien elle-même. */
  menu?(q: Cible, g: Geste, ou: Point): boolean;
  /** Tout se lâche : rien ne reste ouvert. */
  ranger?(): void;
  /** Fait ce que demande une cible ; à l'écran de dire ce qui se pardonne. Rend null quand c'est le cas. */
  faire?<T>(geste: () => T): T | null;
}

export class Souris {
  private tenue: Tenue | null = null;
  private roule: Roule | null = null;
  private clic: { nom: string; x: number; y: number; t: number } | null = null;

  constructor(private readonly autour: Autour) {}

  /** Le numéro du geste en cours ; null : rien n'est tenu, ou cela n'en a pas encore. */
  get numeroTenu(): number | null {
    return this.tenue?.numero ?? null;
  }
  /** Elle règle, tire ou dessine. Ce qui joue tant qu'on le tient n'en est pas. */
  get regle(): boolean {
    return this.tenue !== null && this.tenue.q.tenir === undefined;
  }
  /** Le nom de ce qu'on tient ; null : rien. */
  get tient(): string | null {
    return this.tenue?.q.nom ?? null;
  }

  /** « t » : l'heure de l'appui, en millisecondes. Rend faux s'il n'y avait rien là. */
  appuyer(x: number, y: number, t: number, touches: Touches = SANS_TOUCHE, droit = false): boolean {
    // Le bouton droit pendant qu'on tire : on finit d'abord ce qu'on tient.
    if (this.tenue !== null) {
      if (droit) return true;
      this.lacher(true);
    }
    this.roule = null;
    const q = this.autour.trouver(x, y);
    this.autour.agir?.(q);
    if (q === null) {
      this.clic = null;
      return false;
    }
    if (droit) {
      this.clic = null;
      const g = this.geste(q, x, y, touches);
      if (this.faire(() => this.autour.menu?.(q, g, { x, y })) !== true)
        this.faire(() => (q.droit === undefined ? q.long?.() : q.droit(g)));
      this.autour.bouge?.();
      return true;
    }
    const c = this.clic;
    const proche = c !== null && Math.hypot(x - c.x, y - c.y) * this.autour.echelle() < SEUILS.double;
    const second = proche && c.nom === q.nom && t - c.t < DELAIS.double;
    // Un troisième clic en recommence un.
    this.clic = second ? null : { nom: q.nom, x, y, t };
    const numero = q.prendre === undefined ? null : this.autour.nouveauGeste();
    if (numero !== null) this.faire(() => q.prendre?.({ ...this.geste(q, x, y, touches), numero }));
    // « prendre » a pu changer ce qu'on règle : la valeur se lit après.
    const v0 = this.faire(() => q.valeur?.()) ?? 0;
    const e: Tenue = { q, x, y, vu: { x, y }, dx: 0, dy: 0, sens: null, numero, v0, second, tire: false, touches, rendre: null }; // prettier-ignore
    this.tenue = e;
    if (q.tenir !== undefined) {
      const { tenir } = q;
      e.rendre = this.faire(() => tenir(forceDe(q, y)));
    } else if (q.suivre !== undefined && !(second && q.double !== undefined)) this.suivre(e, x, y, true);
    this.autour.bouge?.();
    return true;
  }

  bouger(x: number, y: number, touches: Touches = SANS_TOUCHE): void {
    const e = this.tenue;
    if (e === null) return;
    const { q, vu } = e;
    e.vu = { x, y };
    e.touches = touches;
    if (q.tenir !== undefined) return this.changer(e, x, y);
    if (q.suivre !== undefined) {
      // Le second appui d'un double clic ne suit rien, tant qu'il n'a pas tiré.
      if (e.second && q.double !== undefined && !e.tire) {
        if (this.loin(e, x, y) < SEUILS.tire) return;
        e.tire = true;
        return this.suivre(e, x, y, true);
      }
      return this.suivre(e, x, y, false);
    }
    if (q.glisser === undefined) {
      // Parti trop loin pour un clic : il ne fera rien.
      if (this.loin(e, x, y) > SEUILS.clic) e.tire = true;
      return;
    }
    let de = vu;
    if (!e.tire) {
      const loin = this.loin(e, x, y);
      if (loin < SEUILS.tire) return;
      e.tire = true;
      e.sens = Math.abs(y - e.y) > Math.abs(x - e.x) ? 'y' : 'x';
      // Le réglage part d'où il était : les points du seuil ne le font pas sauter.
      const k = SEUILS.tire / loin;
      de = { x: e.x + (x - e.x) * k, y: e.y + (y - e.y) * k };
    }
    const k = touches.maj ? FIN : 1;
    const [a, b] = [this.dans(q, x, y), this.dans(q, de.x, de.y)];
    e.dx += (a.x - b.x) * k;
    e.dy += (a.y - b.y) * k;
    const { glisser } = q;
    const g: Geste = { ...a, ...touches, numero: this.numero(e), dx: e.dx, dy: e.dy, sens: e.sens };
    this.faire(() => glisser(e.dx - e.dy, e.v0, g));
  }

  /** « annule » : on le lui a pris ; rien ne se fait, tout se lâche. */
  lacher(annule = false): void {
    const e = this.tenue;
    if (e === null) return;
    this.tenue = null;
    const { q } = e;
    try {
      e.rendre?.();
      if (!annule && !e.tire) {
        const g = { ...this.geste(q, e.vu.x, e.vu.y, e.touches), ...(e.numero === null ? {} : { numero: e.numero }) };
        if (e.second && q.double !== undefined) this.faire(() => q.double?.(g));
        else if (neSaitQueSonMenu(q)) this.faire(() => this.autour.menu?.(q, g, e.vu));
        else this.faire(() => q.faire?.(g));
      }
      // Tirer n'est pas cliquer : le clic d'après n'en est pas le second.
      if (e.tire) this.clic = null;
    } finally {
      this.faire(() => q.lacher?.(annule));
      this.autour.bouge?.();
    }
  }
  toutLacher(): void {
    this.lacher(true);
    this.roule = null;
    this.clic = null;
    this.autour.ranger?.();
  }

  /** La molette : ce qu'elle a tourné, en points (WheelEvent). Rend vrai si quelqu'un l'a prise. */
  rouler(x: number, y: number, dx: number, dy: number, t: number, touches: Touches = SANS_TOUCHE): boolean {
    if (this.tenue !== null) return false;
    const q = this.autour.trouver(x, y);
    if (q?.molette === undefined) return false;
    this.autour.agir?.(q);
    // Avec ⇧, macOS couche la molette : elle reste debout pour nous.
    const chemin = touches.maj && dy === 0 ? -dx : dx - dy;
    const r = this.roule;
    const suite = r !== null && r.nom === q.nom && t - r.t < DELAIS.molette ? r : null;
    if (suite === null) this.faire(() => q.prendre?.(this.geste(q, x, y, touches)));
    const ici: Roule =
      suite ?? { nom: q.nom, v0: this.faire(() => q.valeur?.()) ?? 0, numero: this.autour.nouveauGeste(), d: 0, t, dx: 0, dy: 0 }; // prettier-ignore
    this.roule = ici;
    ici.t = t;
    const g: Geste = { ...this.geste(q, x, y, touches), numero: ici.numero };
    if (q.molette === true) {
      ici.d += chemin * UNITE * (touches.maj ? FIN : 1);
      this.faire(() => q.glisser?.(ici.d, ici.v0, { ...g, dx: ici.d, sens: 'x' }));
    } else {
      const { molette } = q;
      ici.d += chemin / CRAN;
      const debout = touches.maj && dy === 0;
      if (!debout) ici.dx += dx / CRAN;
      ici.dy -= (debout ? dx : dy) / CRAN;
      const crans = Math.trunc(ici.d);
      if (crans === 0) return true;
      ici.d -= crans;
      const axes = {
        dx: ici.dx,
        dy: ici.dy,
        sens: Math.abs(ici.dx) > Math.abs(ici.dy) ? ('x' as const) : ('y' as const),
      };
      ici.dx = ici.dy = 0;
      this.faire(() => molette(crans, { ...g, ...axes }));
    }
    this.autour.bouge?.(true);
    return true;
  }

  // --- Dedans ------------------------------------------------------------------------------------------------

  private faire<T>(geste: () => T): T | null {
    return this.autour.faire === undefined ? geste() : this.autour.faire(geste);
  }
  private loin(e: Tenue, x: number, y: number): number {
    return Math.hypot(x - e.x, y - e.y) * this.autour.echelle();
  }
  private dans(q: Cible, x: number, y: number): Point {
    return q.vers === undefined ? { x, y } : q.vers(x, y);
  }
  /** Un geste qui n'a pas tiré, sous un numéro neuf. */
  private geste(q: Cible, x: number, y: number, touches: Touches): Geste {
    return { ...this.dans(q, x, y), ...touches, numero: this.autour.nouveauGeste(), dx: 0, dy: 0, sens: null };
  }
  private numero(e: Tenue): number {
    return (e.numero ??= this.autour.nouveauGeste());
  }
  private suivre(e: Tenue, x: number, y: number, debut: boolean): void {
    const [p, o] = [this.dans(e.q, x, y), this.dans(e.q, e.x, e.y)];
    const numero = this.numero(e);
    const g: Geste = { ...p, ...e.touches, numero, dx: p.x - o.x, dy: p.y - o.y, sens: null };
    this.faire(() => e.q.suivre?.(p.x, p.y, debut, numero, g));
  }
  private changer(e: Tenue, x: number, y: number): void {
    const la = this.autour.trouver(x, y);
    if (la?.tenir === undefined || la.nom === e.q.nom) return;
    // Elle quitte sa touche quand elle en est franchement sortie, ou franchement entrée dans celle posée dessus (une
    // noire sur sa blanche) : posée sur un bord, elle ne tremble pas entre deux notes.
    const lisiere = SEUILS.lisiere / this.autour.echelle();
    const sortie = !contient(e.q, x, y, lisiere);
    const entree = contient(e.q, x, y) && contient(la, x, y, -lisiere);
    if (!sortie && !entree) return;
    const { rendre } = e;
    const { tenir } = la;
    e.q = la;
    e.rendre = null;
    try {
      e.rendre = this.faire(() => tenir(forceDe(la, y)));
    } finally {
      rendre?.();
      this.autour.bouge?.();
    }
  }
}
