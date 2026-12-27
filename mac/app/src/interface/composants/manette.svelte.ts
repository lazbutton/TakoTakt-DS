// La manette : ce qui règle, au doigt et au clavier, tout élément qui porte un réglage (une cellule, un
// curseur, une macro). Glisser règle ; Maj règle fin ; un double clic ou Entrée ouvre la saisie (ou la
// liste des choix) ; Option-clic ou Suppr rend la valeur par défaut ; les flèches vont d'un cran, Page
// haut et bas de dix, Début et Fin aux bornes ; la molette de la souris règle ce qu'on tient. Les
// calculs sont dans gestes.ts ; ici, seulement les événements.
import { ecrireEnLigne, reglage, type IdReglage, type Reglage } from '../../gen/registre';
import { avancerDe, Glissement, nouveauGeste, parCrans, parTouche, SEUIL, type Changer } from './gestes';

export interface Reglable {
  id: IdReglage;
  valeur: number;
  changer: Changer;
  /** On vient de le prendre (au clic ou au clavier). */
  prendre?: (() => void) | undefined;
  /** Les pixels de toute la course ; sans eux, selon le réglage. */
  pixels?: number | undefined;
  /** Ne suit que le mouvement vertical (un curseur). */
  vertical?: boolean | undefined;
  /** Son nom, si ce n'est pas celui du registre. */
  nom?: string | undefined;
  /** Ce qui s'ajoute à la valeur dite. */
  detail?: string | undefined;
}

/** Deux tours de molette plus proches que cela (ms, par l'heure des événements) sont un même geste. */
const REPIT = 400;
/** Les points de défilement d'un cran. */
const CRAN = 20;

export class Manette {
  /** La saisie, ou la liste des choix, est ouverte. */
  ouverte = $state(false);
  /** Il a le focus : c'est lui que règlent le clavier et la molette. */
  prise = $state(false);
  /** On est en train de le glisser. */
  glisse = $state(false);

  private glissement: Glissement | null = null;
  private x = 0;
  private y = 0;
  private appui = false;
  private geste = 0;
  private reste = 0;
  private derniere = -Infinity;

  constructor(private readonly lire: () => Reglable) {}

  get r(): Reglage {
    return reglage(this.lire().id);
  }

  /** Ce que lit un lecteur d'écran. */
  get attributs() {
    const { valeur, nom, detail, vertical } = this.lire();
    const r = this.r;
    const commun = { tabindex: 0, 'aria-label': nom ?? r.nomLong } as const;
    if (r.genre === 'bascule') return { ...commun, role: 'switch', 'aria-checked': valeur >= 0.5 } as const;
    const dite = ecrireEnLigne(r, valeur);
    return {
      ...commun,
      role: 'slider',
      'aria-valuemin': r.min,
      'aria-valuemax': r.max,
      'aria-valuenow': valeur,
      'aria-valuetext': detail === undefined ? dite : `${dite}, ${detail}`,
      'aria-orientation': vertical === true ? 'vertical' : 'horizontal',
    } as const;
  }

  /** Règle, si la valeur change. */
  private regler(valeur: number, geste: number): void {
    const p = this.lire();
    if (valeur !== p.valeur) p.changer(valeur, geste);
  }

  /** Une valeur choisie ou tapée. */
  readonly poser = (valeur: number): void => this.regler(valeur, nouveauGeste());

  /** Ouvre la saisie ou les choix ; une bascule, elle, bascule. */
  readonly ouvrir = (): void => {
    if (this.r.genre === 'bascule') this.poser(this.lire().valeur >= 0.5 ? 0 : 1);
    else this.ouverte = true;
  };

  readonly evenements = {
    onpointerdown: (e: PointerEvent & { currentTarget: HTMLElement }): void => {
      if (e.button !== 0) return;
      // Sans cela, l'appui commence une sélection de texte ; le focus se donne donc à la main.
      e.preventDefault();
      e.currentTarget.focus();
      if (e.altKey) {
        this.poser(this.r.defaut);
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      this.appui = true;
      this.x = e.clientX;
      this.y = e.clientY;
    },
    onpointermove: (e: PointerEvent): void => {
      if (!this.appui) return;
      const { valeur, pixels, vertical } = this.lire();
      const dx = vertical === true ? 0 : e.clientX - this.x;
      const dy = this.y - e.clientY;
      if (this.glissement === null) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SEUIL) return;
        this.glissement = new Glissement(this.r, valeur, pixels);
        this.glisse = true;
      }
      this.x = e.clientX;
      this.y = e.clientY;
      this.regler(this.glissement.avancer(dx + dy, e.shiftKey), this.glissement.geste);
    },
    onpointerup: (): void => this.lacher(),
    onpointercancel: (): void => this.lacher(),
    onlostpointercapture: (): void => this.lacher(),
    ondblclick: (e: MouseEvent): void => {
      if (!e.altKey) this.ouvrir();
    },
    onkeydown: (e: KeyboardEvent & { currentTarget: HTMLElement }): void => {
      // Les raccourcis de l'app passent.
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) this.ouvrir();
        return;
      }
      if (e.key === 'Escape') {
        e.currentTarget.blur();
        return;
      }
      const v = parTouche(this.r, this.lire().valeur, e.key, e.shiftKey);
      if (v === null) return;
      e.preventDefault();
      if (!e.repeat) this.geste = nouveauGeste();
      this.regler(v, this.geste);
    },
    onwheel: (e: WheelEvent): void => {
      // La molette ne règle que ce qu'on tient : passer dessus en défilant ne change rien.
      if (!this.prise || e.ctrlKey) return;
      e.preventDefault();
      if (e.timeStamp - this.derniere > REPIT) {
        this.geste = nouveauGeste();
        this.reste = 0;
      }
      this.derniere = e.timeStamp;
      // Avec Maj, macOS donne un défilement de côté.
      this.reste -= (e.deltaY === 0 ? e.deltaX : e.deltaY) / CRAN;
      const crans = parCrans(this.r) ? Math.trunc(this.reste) : this.reste;
      this.reste -= crans;
      if (crans !== 0) this.regler(avancerDe(this.r, this.lire().valeur, crans, e.shiftKey), this.geste);
    },
  };

  /** Sur l'élément qui contient aussi la saisie : le focus y reste pendant qu'on tape. */
  readonly focus = {
    onfocusin: (): void => {
      if (!this.prise) this.lire().prendre?.();
      this.prise = true;
    },
    onfocusout: (e: FocusEvent & { currentTarget: HTMLElement }): void => {
      if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) this.prise = false;
    },
  };

  private lacher(): void {
    this.appui = false;
    this.glissement = null;
    this.glisse = false;
  }
}
