// Ce qu'un lieu, une feuille ou la fenêtre compare à sa maquette : un fichier « vue.ts » dans son dossier, que la
// galerie (galerie/grille/) et un seul essai (essais/app/grille-vues.test.ts) trouvent seuls. Le mode d'emploi :
// LISEZMOI.md, « Déclarer une vue ».
//
// Un vue.ts n'importe que des types (import type) : la galerie le lit dans la page, l'essai et outils/galerie.ts
// le lisent sous Node, qui n'a ni Svelte ni fenêtre. Ce dont « poser » a besoin lui est donné.
import type { MessageDuMoteur } from '../../pont/api';
import type { Atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';
import type { Lieu, Lieux, Manettes, Mode, PasTenu } from '../etat/lieux.svelte';
import type { Magasin } from '../etat/magasin.svelte';

/** Les 29 planches de mac/maquettes/grille/. */
export const PLANCHES_GRILLE = [
  'Main',
  'ComposerMelodie',
  'ComposerBasse',
  'ComposerArpege',
  'ComposerAccords',
  'Accord',
  'Sons',
  'Jouer',
  'Exporter',
  'Depart',
  'Duo',
  'ComposerDuo',
  'JouerDuo',
  'Apc',
  'Minilab',
  'Bcr',
  'Manettes',
  'ComposerComplet',
  'JouerComplet',
  'Mixer',
  'SonsComplet',
  'Importer',
  'Sculpter',
  'SculpterSource',
  'SculpterFiltres',
  'SculpterMouvement',
  'SculpterEffets',
  'SculpterFut',
  'Systeme',
] as const;
/** Une planche de la nouvelle interface se nomme « grille/Main ». */
export type PlancheGrille = `grille/${(typeof PLANCHES_GRILLE)[number]}`;

/** La part de pixels différents qu'une zone tolère sans avoir à le justifier. */
export const PERMIS = 0.01;

/** Une zone de la planche, en pixels depuis le coin en haut à gauche, et ce qu'elle tolère. */
export interface ZoneDeVue {
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
  /** La part de pixels différents tolérée, de 0 à 1 ; sans elle, PERMIS (1 %). */
  readonly permis?: number;
  /** Pourquoi elle s'écarte : obligatoire dès que « permis » dépasse PERMIS. */
  readonly raison?: string;
}

/** L'état où la galerie met la fenêtre avant la photo. Ce qui manque reste comme à l'ouverture du morceau. */
export interface EtatDeVue {
  readonly lieu?: Lieu;
  readonly mode?: Mode;
  /** La piste choisie, de 0 à 4. */
  readonly piste?: number;
  /** L'accord choisi dans la progression, à la place d'une piste. */
  readonly accord?: number;
  readonly mesure?: number;
  readonly pasTenu?: PasTenu;
  /** Le dossier de la feuille ouverte. */
  readonly feuille?: string;
  readonly manettes?: Partial<Manettes>;
  /** Le pas du morceau où passe la lecture (8 : « 1.3.1 ») ; null : à l'arrêt. Sans rien : 8. */
  readonly lecture?: number | null;
}

/** Ce que reçoit « poser » : de quoi finir l'état, sans rien importer. */
export interface OutilsDeVue {
  readonly atelier: Atelier;
  readonly lieux: Lieux;
  readonly magasin: Magasin;
  /** Le faux moteur : pont.dire(lot) lui fait dire une télémétrie, pont.envoyes dit ce qu'il a reçu. */
  readonly pont: FauxPont;
  dire(lot: MessageDuMoteur[]): void;
  /** Attend que ce qui est en route arrive : les envois du magasin, une image dessinée. */
  souffler(): Promise<void>;
}

export interface VueGrille {
  /** Son nom, unique : la vue de la galerie est « #grille-<nom> ». */
  readonly nom: string;
  readonly planche: PlancheGrille;
  /** La hauteur de la planche, si ce n'est pas 900. */
  readonly hauteur?: number;
  readonly etat?: EtatDeVue;
  /** Ce que l'état ne dit pas : un pas choisi, une valeur réglée, une télémétrie. Après « etat », avant la photo. */
  readonly poser?: (o: OutilsDeVue) => void | Promise<void>;
  readonly zones: Readonly<Record<string, ZoneDeVue>>;
}
