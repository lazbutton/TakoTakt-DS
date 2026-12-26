// Les manettes dans la fenêtre à deux modes : ce que l'app montre, ce qu'elles demandent, ce qu'elles retiennent.
// Ce qui entre (Evenement) et ce qui part vers un appareil (Lumiere) sont ceux de ../types. S'en servir : LISEZMOI.md.
//
// Une « place » va de 1 à 8 : ce que comptent l'écran et l'APC. Une « tranche » est l'adresse d'une piste dans le
// moteur ; elle ne change pas quand la piste se déplace. Une action donne les deux.
import type { Adresse } from '../../projet';
import type { Tonalite } from '../gamme';
import type {
  Banque,
  EffetDose,
  EffetTenu,
  Fader,
  NomAppareil,
  NoteDeGrille,
  Octets,
  Reglages as ReglagesDAvant,
} from '../types';

export const PLACES = 8;

// --- Ce que l'app montre --------------------------------------------------------------------------

export type Mode = 'compo' | 'live';

/** Les sortes de piste, dans l'ordre de la feuille « Nouvelle piste ». Leur nom va à l'écran du MiniLab, en anglais
 * comme tout ce qui se lit (mac/PLAN-SIMPLE.md). */
export const SORTES = [
  { id: 'batterie', nom: 'Drums' },
  { id: 'basse', nom: 'Bass' },
  { id: 'accords', nom: 'Chords' },
  { id: 'arpege', nom: 'Arp' },
  { id: 'melodie', nom: 'Melody' },
] as const;
export type Sorte = (typeof SORTES)[number]['id'];

/** Les huit teintes que peut prendre une piste. */
export type Teinte = 'rose' | 'bleu' | 'vert' | 'violet' | 'cyan' | 'ambre' | 'menthe' | 'lilas';

/** Une piste, à sa place. */
export interface PisteMontree {
  readonly tranche: number;
  readonly sorte: Sorte;
  readonly nom: string;
  /** Le nom de son son, celui qu'on essaie compris. */
  readonly son: string;
  readonly teinte: Teinte;
  /** Coupée à la main (tranche.muet) : pas celle qu'une autre, écoutée seule, fait taire. */
  readonly coupee: boolean;
  /** Écoutée seule, elle ou, pour un kit, un de ses fûts. */
  readonly seule: boolean;
  /** Aucun pas ne joue. */
  readonly vide: boolean;
  /** Ses réglages, dans leur unité : dB, pano, pour cent. */
  readonly volume: number;
  readonly pano: number;
  readonly echo: number;
  readonly reverbe: number;
}

/** La grille de la piste choisie. Une rangée se compte du bas, depuis 0. */
export interface GrilleMontree {
  /** Les rangées de l'écran : 8 (Batterie, Mélodie, Arpège), 15 (une mélodie sur deux octaves), 6 (Basse), 4
   * (Accords, une note par voix). */
  readonly rangees: number;
  /** La rangée de l'écran que tient la rangée du bas des pads : 0, ou 7 pour la seconde octave. */
  readonly premiere: number;
  /** Les pas du motif, 64 au plus. */
  readonly longueur: number;
  readonly notes: readonly NoteDeGrille[];
  /** Ce que verrouille chaque pas, par son rang dans la piste (fût × 64 + pas pour la batterie) : le « verrous » du
   * projet, tel quel. Un pas sans verrou peut manquer. */
  readonly verrous: Readonly<Record<number, Readonly<Record<string, number>>>>;
}

/** Un réglage que mène un fader ou une molette : où il vit, et sa valeur du moment. */
export interface Mene {
  readonly adresse: Adresse;
  readonly valeur: number;
}

/** Un fût du kit choisi. */
export interface FutMontre {
  readonly nom: string;
  /** Le nom de son son, celui qu'on essaie compris. */
  readonly son: string;
  readonly coupe: boolean;
  readonly seul: boolean;
  /** Les pas qu'il joue avant de recommencer : les siens, sinon ceux du motif. Jamais 0. */
  readonly longueur: number;
  /** Ses huit molettes (HUIT_DU_FUT), dans leur unité. */
  readonly huit: readonly number[];
  /** Ce que règle son fader dans chaque banque ; « macros » est au kit. */
  readonly menes: Readonly<Record<Exclude<Banque, 'macros'>, Mene>>;
  /** Le kit d'usine d'où vient son son, tel quel ; null : un autre son. */
  readonly kit: number | null;
  /** La touche qui le joue à sa hauteur d'origine, près du do du milieu (60). */
  readonly racine: number;
}

/** Ce qu'un kit montre de plus qu'une autre piste. Le Kick est le fût 0. */
export interface KitMontre {
  readonly place: number;
  readonly tranche: number;
  /** Le volume de sa piste, en dB. */
  readonly volume: number;
  readonly choisi: number;
  /** Ce que règlent les molettes : le fût choisi, ou tout le kit. */
  readonly onglet: 'fut' | 'kit';
  readonly futs: readonly FutMontre[];
  /** Combien de kits d'usine tiennent dans la vue des kits. */
  readonly kits: number;
  /** Les scènes disent quels fûts jouent : la batterie seule, pas un second kit. */
  readonly enScenes: boolean;
}

/** Une case de la grille : un pas du motif, une rangée comptée du bas. */
export interface CaseVisee {
  readonly pas: number;
  readonly rangee: number;
}

/** Ce que l'app montre au moment où l'événement arrive. L'app tient ces valeurs ; les manettes ne font que demander. */
export interface Image {
  readonly mode: Mode;
  /** Les huit places, de gauche à droite ; null : une place libre. */
  readonly places: readonly (PisteMontree | null)[];
  /** La place de la piste choisie, de 1 à 8 ; null : aucune piste. */
  readonly choisie: number | null;
  readonly grille: GrilleMontree | null;
  /** Les huit macros de la piste choisie, dans leur unité. */
  readonly macros: readonly number[];
  /** La piste choisie, si elle est un kit ; null : elle n'en est pas un, et rien de ce qui est aux fûts n'existe. */
  readonly kit: KitMontre | null;
  /** Le Live montre les scènes par fût, quelle que soit la piste choisie : la batterie, et pour chaque scène si chaque
   * fût y joue. null : il montre les pistes. */
  readonly scenesDesFuts: { readonly kit: KitMontre; readonly jouent: readonly (readonly boolean[])[] } | null;
  /** Les pas choisis ensemble, dans la piste choisie. */
  readonly choisis: readonly CaseVisee[];
  /** Les huit pas que tiennent les pads : 0 à 7. */
  readonly page: number;
  /** Ce que règlent les huit faders. */
  readonly banque: Banque;
  /** Le volume du général, en dB. */
  readonly general: number;
  /** La piste de plus qu'on demande, et la sorte montrée ; null : aucune. */
  readonly nouvelle: { readonly place: number; readonly sorte: Sorte } | null;
  readonly tonalite: Tonalite;
  readonly lit: boolean;
  /** Pour chaque scène du morceau, si la piste de chaque place y joue. */
  readonly scenes: readonly (readonly boolean[])[];
  /** La scène qui joue ; null : aucune. */
  readonly scene: number | null;
  /** Celle qu'on a demandée et qui attend sa mesure ; celle qui suivra d'elle-même n'en est pas une. */
  readonly demandee: number | null;
  /** Vient-on de jouer quelque chose à garder ? */
  readonly aGarder: boolean;
  readonly aAnnuler: boolean;
  readonly aRefaire: boolean;
  /** Les quatre effets dosés, dans l'ordre d'EFFETS_DOSES, de 0 à 1. */
  readonly doses: readonly number[];
}

/** Ceux d'avant, moins les deux que ces planches retirent : les pads suivent toujours l'écran, et une seule piste est
 * choisie pour tous. « melodie » : la première piste de cette sorte. */
export type Reglages = Pick<ReglagesDAvant, 'lumiere' | 'clavier' | 'ramene' | 'appris'>;
export const REGLAGES: Reglages = { lumiere: 0.75, clavier: 'choisie', ramene: false, appris: [] };

// --- Ce qui sort -----------------------------------------------------------------------------------------

/** La piste que vise une action. */
export interface PisteVisee {
  readonly place: number;
  readonly tranche: number;
}
export type PasVise = PisteVisee & CaseVisee;
/** Un même numéro vaut une seule annulation. */
interface Geste {
  readonly geste: number;
}

/** Ce que l'app doit faire. Le tableau de LISEZMOI.md dit comment. */
export type Action =
  /** Un réglage du projet, dans son unité : un fader, une macro, le tempo. */
  | ({ readonly faire: 'regler'; readonly adresse: Adresse; readonly valeur: number } & Geste)
  // Les pistes
  | ({ readonly faire: 'choisir' } & PisteVisee)
  | ({ readonly faire: 'couper'; readonly coupee: boolean } & PisteVisee & Geste)
  | ({ readonly faire: 'isoler'; readonly seule: boolean } & PisteVisee & Geste)
  | ({ readonly faire: 'couper_fut'; readonly fut: number; readonly coupe: boolean } & PisteVisee & Geste)
  | ({ readonly faire: 'vider' } & PisteVisee & Geste)
  // Les fûts d'un kit
  /** Le fût qu'on règle ; le panneau revient au sien. */
  | ({ readonly faire: 'choisir_fut'; readonly fut: number } & PisteVisee)
  /** Le panneau, et donc les molettes, à tout le kit. */
  | ({ readonly faire: 'regler_le_kit' } & PisteVisee)
  | ({ readonly faire: 'isoler_fut'; readonly fut: number; readonly seul: boolean } & PisteVisee & Geste)
  | ({ readonly faire: 'vider_fut'; readonly fut: number } & PisteVisee & Geste)
  /** Ce fût prend le son du même fût de ce kit d'usine, et lui seul. */
  | ({ readonly faire: 'prendre_fut'; readonly fut: number; readonly kit: number } & PisteVisee & Geste)
  | ({ readonly faire: 'retirer_piste' } & PisteVisee & Geste)
  /** Demander une piste de plus à cette place ; null : y renoncer. Puis montrer cette sorte, puis la créer. */
  | { readonly faire: 'demander'; readonly place: number | null }
  | { readonly faire: 'sorte'; readonly sorte: Sorte }
  | ({ readonly faire: 'creer'; readonly place: number; readonly sorte: Sorte } & Geste)
  // Les pas
  | ({ readonly faire: 'poser' } & PasVise & Geste)
  /** Retirer la note qui commence à ce pas, avec tout ce qu'elle porte : ses verrous aussi. */
  | ({ readonly faire: 'retirer' } & PasVise & Geste)
  /** Le pas prend cette note et cette force ; pour la batterie, « note » est le fût. */
  | ({ readonly faire: 'poser_note'; readonly note: number; readonly velocite: number } & PasVise & Geste)
  /** L'opération « verrouiller », telle quelle : « rang » est celui du pas dans la piste. */
  | ({
      readonly faire: 'verrouiller';
      readonly rang: number;
      readonly cible: string;
      readonly valeur: number;
    } & PisteVisee &
      Geste)
  /** Les pas choisis sont maintenant ceux-là, et eux seuls. */
  | ({ readonly faire: 'choisir_pas'; readonly pas: readonly CaseVisee[] } & PisteVisee)
  | ({ readonly faire: 'doubler' } & PisteVisee & Geste)
  // Ce que montrent les pads et les faders
  | { readonly faire: 'page'; readonly page: number }
  | ({ readonly faire: 'octave'; readonly sens: 1 | -1 } & PisteVisee)
  | { readonly faire: 'banque'; readonly banque: Banque }
  | { readonly faire: 'aller'; readonly mode: Mode }
  // Le morceau
  | { readonly faire: 'annuler' }
  | { readonly faire: 'refaire' }
  | { readonly faire: 'garder' }
  | { readonly faire: 'lire' }
  | { readonly faire: 'arreter' }
  // Le live
  | { readonly faire: 'lancer'; readonly scene: number }
  | ({ readonly faire: 'scene'; readonly scene: number; readonly joue: boolean } & PisteVisee & Geste)
  /** Les scènes par fût s'ouvrent, ou se referment. */
  | { readonly faire: 'scenes_des_futs'; readonly ouvertes: boolean }
  | ({
      readonly faire: 'scene_fut';
      readonly scene: number;
      readonly fut: number;
      readonly joue: boolean;
    } & PisteVisee &
      Geste)
  /** L'énergie que tient la main, de −1 à 1 ; 0 : comme c'est écrit. */
  | { readonly faire: 'energie'; readonly dose: number }
  | { readonly faire: 'tenir'; readonly effet: EffetTenu; readonly dose: number }
  | { readonly faire: 'doser'; readonly effet: EffetDose; readonly dose: number }
  // Jouer, choisir un son. Une note de velocite 0 se relâche ; un fût se frappe.
  | { readonly faire: 'note'; readonly tranche: number; readonly note: number; readonly velocite: number }
  | { readonly faire: 'fut'; readonly tranche: number; readonly fut: number; readonly velocite: number }
  /** Un fût roule : 1 à 4, de 1/16 à 1/64 ; 0 : lâché. */
  | { readonly faire: 'rouler'; readonly tranche: number; readonly fut: number; readonly pas: number }
  | ({ readonly faire: 'son'; readonly sens: 1 | -1 } & PisteVisee)
  | ({ readonly faire: 'garder_son' } & PisteVisee)
  | ({ readonly faire: 'son_fut'; readonly fut: number; readonly sens: 1 | -1 } & PisteVisee)
  | ({ readonly faire: 'garder_fut'; readonly fut: number } & PisteVisee)
  // Vers l'appareil
  | { readonly faire: 'envoyer'; readonly appareil: NomAppareil; readonly octets: Octets }
  | { readonly faire: 'rallumer'; readonly appareil: NomAppareil };

// --- Ce que les manettes retiennent ---------------------------------------------------------------------

/** Un doigt sur un pad de l'APC : ce qu'il a commencé, pour le finir quand il se lève. */
export type Tenu =
  | ({
      readonly quoi: 'pas';
      readonly tranche: number;
      /** La vue où il s'est posé : ailleurs, le lever ne retire rien. */
      readonly vue: string;
      /** Posé par ce doigt, ou déjà tenu par un autre : le lever ne retire pas la note. */
      readonly neuf: boolean;
      /** A servi à autre chose (une note, un verrou) : le lever ne retire pas la note. */
      readonly servi: boolean;
    } & CaseVisee &
      Geste)
  | { readonly quoi: 'note'; readonly tranche: number; readonly note: number }
  | { readonly quoi: 'fut' }
  | { readonly quoi: 'roule'; readonly tranche: number; readonly fut: number; readonly pas: number };

/** Un bouton de droite tenu, et s'il a déjà servi : sinon, le lâcher vaut un appui seul. */
export interface BoutonTenu {
  readonly bouton: number;
  readonly servi: boolean;
}

/** Ce que font les boutons du bas. */
export type RoleDuBas = 'choisir' | 'couper' | 'isoler' | 'effacer';

export interface EtatApc {
  readonly branche: boolean;
  readonly shift: boolean;
  /** Les boutons de droite tenus, le dernier pressé en dernier. */
  readonly droite: readonly BoutonTenu[];
  /** Le rôle que Shift + MUTE ou SOLO a gardé sous les boutons du bas, jusqu'à SELECT. */
  readonly garde: 'couper' | 'isoler' | null;
  /** La vue Notes et son octave, que seule l'APC montre. */
  readonly notes: boolean;
  /** Dans la vue Notes d'un kit : les kits d'usine, au lieu de jouer. */
  readonly kits: boolean;
  /** « Dans le kit » de cette tranche : le bas et les faders sont à ses fûts. null : à toutes les pistes. */
  readonly dansLeKit: number | null;
  readonly octave: number;
  readonly faders: readonly Fader[];
  readonly tenus: Readonly<Record<string, Tenu>>;
}

export interface EtatMinilab {
  readonly branche: boolean;
  readonly shift: boolean;
  readonly molettes: readonly (number | null)[];
  readonly faders: readonly Fader[];
  /** Les effets tenus. */
  readonly tenus: readonly number[];
  /** L'énergie que sa bande tient, de −1 à 1. */
  readonly energie: number;
  /** Son programme, d'après ce qu'il envoie ; null : on ne sait pas encore. */
  readonly programme: 'daw' | 'arturia' | null;
}

export interface Etat {
  readonly apc: EtatApc;
  readonly minilab: EtatMinilab;
  /** Le numéro du dernier geste, et la commande continue qui le mène. */
  readonly geste: number;
  readonly mene: string;
  /** Les heures des derniers taps. */
  readonly taps: readonly number[];
}

/** Ce que rend tout ce qui change quelque chose. */
export interface Suite {
  readonly etat: Etat;
  readonly actions: readonly Action[];
}
