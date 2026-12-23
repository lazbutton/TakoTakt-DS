// Les manettes : ce qui entre, ce que l'app montre, ce qui sort. Du TypeScript pur : ni écran, ni moteur, ni horloge.
// Les faits sur les appareils : mac/contrats/MANETTES.md. S'en servir : LISEZMOI.md.
import type { Adresse, Projet } from '../projet';

export type NomAppareil = 'apc' | 'minilab';
export const APPAREILS: readonly NomAppareil[] = ['apc', 'minilab'];

// --- Ce qui entre -------------------------------------------------------------------------------

/** Un message d'une surface, tel qu'il arrive. Les canaux vont de 0 à 15. */
export interface Message {
  readonly appareil: NomAppareil;
  /** Le port : « notes » pour « APC mini mk2 Notes », sinon rien. */
  readonly port?: 'notes';
  /** « pression » : celle d'une note ; « pression_canal » : celle de tout le canal (numero ne compte pas). */
  readonly sorte: 'note' | 'controle' | 'pression' | 'pression_canal';
  readonly canal: number;
  readonly numero: number;
  /** De 0 à 127. Une note relâchée vaut 0, comme une note de vélocité nulle. */
  readonly valeur: number;
  /** Quand, en ms, sur n'importe quelle horloge qui ne recule pas. Seul le tap s'en sert ; sans elle, il ne fait rien. */
  readonly heure?: number;
}

/** Une note que le clavier vient de jouer, telle que le moteur la dit (note_jouee) : ramenée dans la gamme s'il le
 * faut, le numéro du fût pour la batterie. velocite 0 : relâchée. */
export interface Touche {
  readonly sorte: 'touche';
  readonly piste: number;
  readonly note: number;
  readonly velocite: number;
}

/** Un message exclusif (SysEx) d'une surface, entier, de 0xF0 à 0xF7. */
export interface Exclusif {
  readonly appareil: NomAppareil;
  readonly sorte: 'exclusif';
  readonly octets: readonly number[];
}

export type Evenement = Message | Touche | Exclusif;

// --- Ce que l'app montre --------------------------------------------------------------------------

/** Une note de la grille d'une piste. La rangée se compte du bas, comme dans maquettes/grille/donnees.json. */
export interface NoteDeGrille {
  readonly pas: number;
  readonly rangee: number;
  readonly duree: number;
  /** De 0 à 1 : 1 fort, 0,72 moyen, 0,45 doux. */
  readonly force: number;
}

/** La grille d'une piste, avec les rangées de l'écran : 8 (Batterie, Mélodie, Arpège), 6 (Basse), 4 (Accords). */
export interface Grille {
  readonly rangees: number;
  readonly notes: readonly NoteDeGrille[];
}

export type LieuMontre = 'composer' | 'jouer';
export type Banque = 'volumes' | 'panos' | 'echo' | 'reverbe' | 'macros';

/** Ce que l'app montre au moment où l'événement arrive. L'app tient ces valeurs ; les manettes ne font que demander. */
export interface Image {
  readonly projet: Projet;
  /** Sculpter se compte avec Composer, Mixer avec Jouer. */
  readonly lieu: LieuMontre;
  /** La colonne choisie : les cinq pistes, puis Kick, Caisse, Charley. */
  readonly colonne: number;
  /** Les huit pas que montrent les pads : 0 à 7. */
  readonly page: number;
  /** Ce que règlent les huit faders. */
  readonly banque: Banque;
  /** La grille de chacune des cinq pistes. */
  readonly grilles: readonly Grille[];
  /** Le nom du son de chaque piste, celui qu'on essaie compris. */
  readonly sons: readonly string[];
  readonly lit: boolean;
  /** La scène qui joue ; null : aucune. */
  readonly scene: number | null;
  /** Celle qu'on a demandée et qui attend sa mesure ; null : aucune. Celle qui suivra d'elle-même n'en est pas une. */
  readonly demandee: number | null;
  /** Vient-on de jouer quelque chose à garder ? */
  readonly aGarder: boolean;
  /** Les quatre effets dosés, dans l'ordre d'EFFETS_DOSES, de 0 à 1. */
  readonly doses: readonly number[];
}

// --- Les réglages (la page Réglages des contrôleurs) ------------------------------------------------

/** Un message appris à la main : il l'emporte sur le profil. */
export interface Appris extends Pick<Message, 'appareil' | 'sorte' | 'canal' | 'numero'> {
  readonly commande: Commande;
}

export interface Reglages {
  /** « Les pads suivent l'écran ». Non : l'APC garde sa vue, sa page et, détachée, sa colonne. */
  readonly padsSuivent: boolean;
  /** « Lumière des pads », de 0 à 1. */
  readonly lumiere: number;
  /** « Le clavier joue » : la piste choisie, ou toujours la Mélodie. */
  readonly clavier: 'choisie' | 'melodie';
  /** « Hors de la gamme » : false, libre ; true, ramené. */
  readonly ramene: boolean;
  /** « Ensemble » : true, liés ; false, indépendants. */
  readonly lies: boolean;
  readonly appris: readonly Appris[];
}

export const REGLAGES: Reglages = {
  padsSuivent: true,
  lumiere: 0.75,
  clavier: 'choisie',
  ramene: false,
  lies: true,
  appris: [],
};

// --- Les commandes d'un appareil ----------------------------------------------------------------------

/** Quel bouton, quel pad, quelle molette : ce qu'un profil fait d'un message. n compte de gauche à droite, de haut en
 * bas ; pour les 64 pads de l'APC, depuis le bas à gauche, comme l'appareil. */
export interface Commande {
  readonly nom:
    | 'pad' // APC : 0 à 63 ; MiniLab, pads A : 0 à 7, pads B : 8 à 15
    | 'bas' // APC : les huit boutons sous les pads
    | 'droite' // APC : les huit boutons à droite
    | 'shift'
    | 'fader' // APC : 0 à 8, le général en dernier ; MiniLab : 0 à 3
    | 'molette' // MiniLab : 0 à 7
    | 'centrale' // MiniLab : la molette de l'écran ; n vaut 1 avec Shift
    | 'pousser' // la même, appuyée ; n vaut 1 avec Shift
    | 'shift_pad' // MiniLab : Shift et un pad, 3 à 7 (0 à 2 sont à l'appareil)
    | 'note'; // APC, en mode Note : n est la note à jouer
  readonly n: number;
}

// --- Ce qui sort -----------------------------------------------------------------------------------------

export const EFFETS_DOSES = ['filtre', 'echo', 'reverbe', 'distorsion'] as const;
export type EffetDose = (typeof EFFETS_DOSES)[number];
export const EFFETS_TENUS = ['break', 'roulement', 'gel', 'hachoir', 'bits', 'flanger', 'grains', 'infini'] as const;
export type EffetTenu = (typeof EFFETS_TENUS)[number];

/** Un pas tenu ou touché. La rangée se compte du bas ; pour la batterie, futDeRangee donne le fût. */
export interface PasVise {
  readonly piste: number;
  readonly pas: number;
  readonly rangee: number;
}

/** Ce que l'app doit faire. « geste » : un même numéro vaut une seule annulation. */
export type Action =
  /** Un réglage du projet, dans son unité : atelier.regler(adresse, valeur, geste). */
  | { readonly faire: 'regler'; readonly adresse: Adresse; readonly valeur: number; readonly geste: number }
  /** Poser une note, ou la retirer (celle qui commence à ce pas). */
  | ({ readonly faire: 'poser'; readonly geste: number } & PasVise)
  | ({ readonly faire: 'retirer'; readonly geste: number } & PasVise)
  /** Le pas tenu prend cette note et cette force ; pour la batterie, « note » est le fût. */
  | ({
      readonly faire: 'poser_note';
      readonly note: number;
      readonly velocite: number;
      readonly geste: number;
    } & PasVise)
  /** Le pas tenu verrouille une cible de sa piste : l'opération « verrouiller », telle quelle. « pas » est son rang
   * dans la piste (fût × 64 + pas pour la batterie). */
  | {
      readonly faire: 'verrouiller';
      readonly piste: number;
      readonly pas: number;
      readonly cible: string;
      readonly valeur: number;
      readonly geste: number;
    }
  /** Choisir une colonne : une piste (0 à 4), ou un des trois fûts de la batterie (5 à 7). */
  | { readonly faire: 'choisir'; readonly colonne: number }
  | { readonly faire: 'aller'; readonly lieu: LieuMontre }
  | { readonly faire: 'page'; readonly page: number }
  | { readonly faire: 'banque'; readonly banque: Banque }
  /** Montrer les notes d'une octave plus haut (1) ou plus bas (−1) dans la grille de cette piste. */
  | { readonly faire: 'octave'; readonly piste: number; readonly sens: 1 | -1 }
  | { readonly faire: 'lancer'; readonly scene: number }
  | { readonly faire: 'lire' }
  | { readonly faire: 'arreter' }
  /** Garder dans les pas ce qu'on vient de jouer : atelier.capturer(). */
  | { readonly faire: 'garder' }
  /** N'écouter que ce fût, comme le casque de Jouer (fut_jeu.solo). Une piste passe par « regler » (tranche.solo). */
  | { readonly faire: 'isoler_fut'; readonly fut: number }
  /** Jouer une note, ou un fût ; velocite 0 : la relâcher. */
  | { readonly faire: 'note'; readonly piste: number; readonly note: number; readonly velocite: number }
  | { readonly faire: 'fut'; readonly fut: number; readonly velocite: number }
  /** Un effet tenu : sa dose, de 0 à 1 ; 0 : lâché. */
  | { readonly faire: 'tenir'; readonly effet: EffetTenu; readonly dose: number }
  | { readonly faire: 'doser'; readonly effet: EffetDose; readonly dose: number }
  /** Écouter le son suivant (1) ou précédent (−1) de cette piste, sans l'écrire ; puis garder celui qu'on écoute. */
  | { readonly faire: 'son'; readonly piste: number; readonly sens: 1 | -1 }
  | { readonly faire: 'garder_son'; readonly piste: number }
  /** Envoyer ces octets à l'appareil, tout de suite et dans l'ordre. */
  | { readonly faire: 'envoyer'; readonly appareil: NomAppareil; readonly octets: Octets }
  /** L'appareil a pu tout oublier : renvoyer toutes ses lumières, pas seulement ce qui a changé. */
  | { readonly faire: 'rallumer'; readonly appareil: NomAppareil };

export type Octets = readonly number[];

/** Une lumière, ou l'écran : « cle » dit laquelle, « octets » est le message entier. */
export interface Lumiere {
  readonly cle: string;
  readonly octets: Octets;
}
export type Lumieres = Readonly<Record<NomAppareil, readonly Lumiere[]>>;

// --- Ce que les manettes retiennent ---------------------------------------------------------------------

/** Un doigt sur un pad de l'APC : ce qu'il a commencé, pour le finir quand il se lève. */
export type Tenu =
  | ({
      readonly quoi: 'pas';
      /** La vue où il s'est posé : ailleurs, le lever ne retire rien. */
      readonly vue: string;
      /** Posé par ce doigt, ou déjà tenu par un autre : le lever ne retire pas la note. */
      readonly neuf: boolean;
      /** A servi à autre chose (une note, un verrou) : le lever ne retire pas la note. */
      readonly servi: boolean;
      readonly geste: number;
    } & PasVise)
  | { readonly quoi: 'note'; readonly piste: number; readonly note: number };

/** Un fader : ce qu'il règle depuis qu'il l'a repris, et où il l'a mis (null : pas repris). */
export interface Fader {
  readonly place: number | null;
  readonly cible: string;
  readonly pose: number | null;
}

export interface EtatApc {
  readonly branche: boolean;
  readonly shift: boolean;
  /** La vue Notes, que seule l'APC montre. */
  readonly notes: boolean;
  readonly octave: number;
  /** Sa vue, sa page et sa colonne à elle, quand ses pads ne suivent pas l'écran. */
  readonly lieu: LieuMontre;
  readonly page: number;
  readonly colonne: number;
  readonly faders: readonly Fader[];
  readonly tenus: Readonly<Record<string, Tenu>>;
}

export interface EtatMinilab {
  readonly branche: boolean;
  readonly shift: boolean;
  /** Sa piste à lui, quand les deux sont détachés. */
  readonly piste: number;
  readonly molettes: readonly (number | null)[];
  readonly faders: readonly Fader[];
  /** Les effets tenus. */
  readonly tenus: readonly number[];
  /** Son programme, d'après ses molettes et ses faders ; null : on ne sait pas encore. */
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
