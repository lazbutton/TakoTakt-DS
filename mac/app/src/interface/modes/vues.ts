// Ce qu'une zone, un tiroir, une feuille ou la fenêtre à deux modes compare à sa maquette : un fichier « vue.ts »
// dans son dossier, qui exporte VUES_COMPO, et que la galerie (galerie/compo/) et un seul essai
// (essais/app/compo-vues.test.ts) trouvent seuls. Le mode d'emploi : LISEZMOI.md, « Déclarer une vue ».
//
// Un vue.ts n'importe que des types (import type) : la galerie le lit dans la page, l'essai et outils/galerie.ts
// le lisent sous Node, qui n'a ni Svelte ni fenêtre. Ce dont « poser » a besoin lui est donné.
import type { MessageDuMoteur } from '../../pont/api';
import type { Atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';
import type { Lieux, Manettes, PasTenu } from '../etat/lieux.svelte';
import type { Magasin } from '../etat/magasin.svelte';
import type { Mode, Modes } from '../etat/modes.svelte';
import type { Mesures } from './taille';

/** Les 17 planches de mac/maquettes/compo/, et la taille de fenêtre où chacune se photographie : celle que dit
 * « planches » de donnees.json (un essai les compare). */
export const PLANCHES_COMPO = {
  Compo: [1440, 900],
  CompoMelodie: [1440, 900],
  CompoQuatre: [1440, 900],
  CompoCouper: [1440, 900],
  CompoAjouter: [1440, 900],
  CompoMenu: [1440, 900],
  CompoDuo: [1440, 900],
  CompoReperes: [1440, 900],
  CompoApc: [1440, 900],
  CompoMinilab: [1440, 900],
  CompoStructure: [1440, 900],
  CompoMixage: [1440, 900],
  CompoGrand: [2560, 1440],
  CompoGrandMelodie: [2560, 1440],
  CompoGrandQuatre: [2560, 1440],
  CompoMoyen: [1920, 1080],
  CompoTailles: [1440, 900],
} as const satisfies Record<string, readonly [number, number]>;
export type NomDePlancheCompo = keyof typeof PLANCHES_COMPO;
/** Une planche de Compo se nomme « compo/Compo ». */
export type PlancheCompo = `compo/${NomDePlancheCompo}`;

/** Les trois tailles de capture : le portable, un écran moyen, le 27 pouces. */
export const TAILLES_DE_CAPTURE = [
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const;

/** La taille de fenêtre où se photographie cette planche. */
export function tailleDeLaPlanche(planche: PlancheCompo): readonly [number, number] {
  return PLANCHES_COMPO[planche.slice('compo/'.length) as NomDePlancheCompo];
}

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
export interface EtatDeVueCompo {
  readonly mode?: Mode;
  /** La tranche de la piste choisie. Sans rien : la batterie (4), comme sur les planches. */
  readonly piste?: number;
  /** Le dossier du tiroir déplié. */
  readonly tiroir?: string;
  /** Les mesures demandées (« Voir ») ; sans rien : celles qui tiennent. */
  readonly voir?: Mesures;
  /** La bande repliée en places, dans une grande fenêtre. */
  readonly replie?: boolean;
  /** La mesure regardée, de 0 à 3. */
  readonly mesure?: number;
  readonly pasTenu?: PasTenu;
  /** L'accord choisi dans la progression. */
  readonly accord?: number;
  /** Le dossier de la feuille ouverte. */
  readonly feuille?: string;
  readonly manettes?: Partial<Manettes>;
  /** Le pas du morceau où passe la lecture (8 : « 1.3.1 ») ; null : à l'arrêt. Sans rien : 8. */
  readonly lecture?: number | null;
  /** « Expert » allumé (S200) ; sans rien : éteint, comme au premier lancement. */
  readonly expert?: boolean;
}

/** Ce que reçoit « poser » : de quoi finir l'état, sans rien importer. */
export interface OutilsDeVueCompo {
  readonly atelier: Atelier;
  readonly modes: Modes;
  readonly lieux: Lieux;
  readonly magasin: Magasin;
  /** Le faux moteur : pont.dire(lot) lui fait dire une télémétrie, pont.envoyes dit ce qu'il a reçu. */
  readonly pont: FauxPont;
  dire(lot: MessageDuMoteur[]): void;
  /** Attend que ce qui est en route arrive : les envois du magasin, une image dessinée. */
  souffler(): Promise<void>;
}

export interface VueCompo {
  /** Son nom, unique : la vue de la galerie est « #compo-<nom> ». */
  readonly nom: string;
  /** Sa planche : elle dit aussi la taille de la fenêtre photographiée. */
  readonly planche: PlancheCompo;
  readonly etat?: EtatDeVueCompo;
  /** Ce que l'état ne dit pas : un pas choisi, une valeur réglée, une télémétrie. Après « etat », avant la photo. */
  readonly poser?: (o: OutilsDeVueCompo) => void | Promise<void>;
  readonly zones: Readonly<Record<string, ZoneDeVue>>;
}
