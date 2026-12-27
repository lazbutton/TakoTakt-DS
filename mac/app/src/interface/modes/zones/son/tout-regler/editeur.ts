// Ce que le rouleau attend de ce qu'il édite, que ce soit une piste d'instrument (notes.ts, sur la logique de
// ecrans/pas/) ou les huit fûts (frappes.svelte.ts). L'écran ne connaît que cela.
//
// Tout ce qui se choisit porte un numéro, « id » : pour une note, son pas compté depuis le début du morceau ; pour une
// frappe, ce pas et son fût. Un geste (un numéro de nouveauGeste) se calcule toujours depuis les pas d'avant lui, et
// ne fait qu'une annulation.
import type { IdReglage } from '../../../../../gen/registre';
import type { Pas } from '../../../../../modele';
import type { Cible, Groupe } from '../../../../ecrans/pas/verrous';

/** Une note ou une frappe qui joue. */
export interface NoteVue {
  readonly id: number;
  readonly k: number;
  /** Sa note ; à la batterie, son fût. */
  readonly note: number;
  /** En pas. */
  readonly duree: number;
  readonly velocite: number;
  /** Une de celles que le hasard peut tirer. */
  readonly faible: boolean;
}

/** Ce qui était choisi quand un geste a commencé. */
export interface Depuis {
  readonly choisis: readonly number[];
  readonly ici: number;
}

/** De combien on monte : d'une rangée à une autre (on traîne), ou de crans (les flèches). */
export type Montee = { readonly de: number; readonly a: number } | { readonly crans: number };

/** Une barre de la voie d'un réglage verrouillé ; null : ce pas ne le verrouille pas. */
export interface Barre {
  readonly id: number;
  readonly k: number;
  readonly part: number | null;
}

/** Les réglages d'un pas que la batterie a aussi. */
export type CourtCommun = 'velocite' | 'chance' | 'roulement' | 'elan' | 'decalage';

export interface Editeur {
  /** Les huit fûts, plutôt que des notes. */
  readonly futs: boolean;
  /** Ce que dure un pas, en impulsions. */
  readonly d: number;
  readonly longueur: number;
  /** Au bout de combien tout recommence pareil, en impulsions. */
  readonly periode: number;
  readonly choisis: readonly number[];
  /** Celui que montre le panneau : toujours un des choisis. */
  readonly ici: number;
  /** Ce pas-là, dans le motif. */
  readonly pas: Pas;
  readonly actif: boolean;

  k(id: number): number;
  /** Le même pour tous les tours du motif. */
  rang(id: number): number;
  /** Ce qu'on choisirait à ce pas et à cette rangée. */
  idA(k: number, note: number): number;
  notesEntre(de: number, a: number): NoteVue[];
  /** Ce qui s'écrit dans la voie de la force : une barre par pas. */
  forces(notes: readonly NoteVue[]): NoteVue[];
  /** « A#4 », « Kick » ; vide : il ne joue pas. */
  nom(id: number): string;
  /** « 1.3.1 ». */
  place(id: number): string;

  choisir(id: number): void;
  /** Celui-là, parmi les choisis : c'est lui que montre le panneau. */
  prendre(id: number): void;
  /** Avec Maj : l'ajoute aux choisis, ou l'en retire. */
  ajouter(id: number): void;
  choisirCeux(ids: readonly number[]): void;
  toutChoisir(): void;
  /** Le pas d'à côté ; « etendre » : en plus de ceux qui le sont déjà. */
  voisin(dk: number, etendre: boolean): void;

  /** Pose une note ; « duree » : en pas, sinon celle que ce pas avait. */
  poser(k: number, note: number, geste: number, duree?: number): void;
  mener(depuis: Depuis, dk: number, montee: Montee | null, geste: number, copie?: boolean): void;
  /** Au clavier : d'un cran de plus. Une touche tenue garde son geste. */
  pousser(dk: number, crans: number, geste: number): void;
  etirer(dp: number, geste: number): void;
  etirerEncore(dp: number, geste: number): void;
  effacer(): void;
  /** La gomme : ceux-là en plus de ceux qu'elle a déjà pris dans ce geste. */
  gommer(ids: readonly number[], geste: number): void;
  /** Allume ou éteint les choisis ; éteints, ils gardent leurs réglages. */
  basculer(): void;

  /** « pas.velocite », « frappe.velocite ». */
  id(court: CourtCommun): IdReglage;
  valeur(id: IdReglage): number;
  regler(id: IdReglage, valeur: number, geste?: number): void;
  peindreForce(ids: readonly number[], velocite: number | null, geste: number): void;

  /** Ce que montrent les deux rangées du panneau ; la voie montre celle qu'on tient. */
  readonly cibles: readonly (Cible | null)[];
  readonly tenue: number;
  tenir(voie: number): void;
  montrerVoie(voie: number, c: Cible): void;
  readonly coteDs: boolean;
  valeurDe(c: Cible): { valeur: number; verrouille: boolean };
  /** Tout ce que verrouille le pas choisi. */
  readonly verrousDuPas: readonly Cible[];
  verrouillerA(c: Cible, valeur: number, geste?: number): void;
  verrouiller(c: Cible): void;
  liberer(cibles: readonly Cible[]): void;
  peindreVerrou(ids: readonly number[], c: Cible, part: number | null, geste: number): void;
  barres(ks: readonly number[], c: Cible): Barre[];
  groupes(): Groupe[];
  proposees(): Cible[];

  copier(): boolean;
  couper(): void;
  coller(): void;
  /** Redit les choisis juste après eux ; tout le motif choisi : il double. */
  dupliquer(): void;
  /** Le motif deux fois de suite, et deux fois plus long ; faux : il n'y a pas la place. */
  readonly peutDoubler: boolean;
  doubler(): void;
}
