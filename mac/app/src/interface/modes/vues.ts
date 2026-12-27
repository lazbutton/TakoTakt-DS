// Ce qu'une zone, un tiroir, une feuille ou la fenêtre à deux modes compare à sa maquette : un fichier « vue.ts »
// dans son dossier, qui exporte VUES_COMPO, et que la galerie (galerie/compo/) et un seul essai
// (essais/app/compo-vues.test.ts) trouvent seuls. Le mode d'emploi : LISEZMOI.md, « Déclarer une vue ».
//
// Un vue.ts n'importe que des types (import type) : la galerie le lit dans la page, l'essai et outils/galerie.ts
// le lisent sous Node, qui n'a ni Svelte ni fenêtre. Ce dont « poser » a besoin lui est donné.
import type { MessageDuMoteur } from '../../pont/api';
import type { Atelier } from '../etat/atelier.svelte';
import type { FauxPont } from '../etat/faux';
import type { Futs } from '../etat/futs.svelte';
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
/** Les planches de la batterie (S300), dans mac/maquettes/batterie/ : 1440 × 900, sauf la grande. Une vue contre l'une
 * d'elles s'ouvre sur le morceau de ces planches (galerie/futs/morceau.ts), la batterie choisie. */
export const PLANCHES_DES_FUTS = [
  'Drums',
  'DrumsHat',
  'DrumsHit',
  'DrumsEnergy',
  'DrumsKits',
  'DrumsMap',
  'DrumsShape',
  'DrumsSample',
  'DrumsLive',
  'DrumsMixer',
  'DrumsDuo',
  'DrumsGrand',
] as const;
/** Une planche de Compo se nomme « compo/Compo », une de la batterie « batterie/Drums ». */
export type PlancheCompo = `compo/${NomDePlancheCompo}` | `batterie/${(typeof PLANCHES_DES_FUTS)[number]}`;
export const estDesFuts = (planche: PlancheCompo): boolean => planche.startsWith('batterie/');

/** Les trois tailles de capture : le portable, un écran moyen, le 27 pouces. */
export const TAILLES_DE_CAPTURE = [
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const;

/** La taille de fenêtre où se photographie cette planche. */
export function tailleDeLaPlanche(planche: PlancheCompo): readonly [number, number] {
  if (estDesFuts(planche)) return planche === 'batterie/DrumsGrand' ? [2560, 1440] : [1440, 900];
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
  /** Dans un kit (S300) : le fût choisi, ce que montre le centre, la voie de la loupe, l'onglet, le Live des fûts. */
  readonly futs?: {
    readonly choisi?: number;
    readonly vue?: Futs['vue'];
    readonly voie?: Futs['voie'];
    readonly onglet?: Futs['onglet'];
    readonly scenes?: boolean;
    readonly panneau?: boolean;
    readonly mixage?: boolean;
  };
}

/** Ce que reçoit « poser » : de quoi finir l'état, sans rien importer. */
export interface OutilsDeVueCompo {
  readonly atelier: Atelier;
  readonly futs: Futs;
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
