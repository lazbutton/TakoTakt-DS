// Les manettes : ce qui entre, ce que l'app montre, ce qui sort. Du TypeScript pur : ni écran, ni moteur, ni horloge.
// Les faits sur les appareils : mac/contrats/MANETTES.md. S'en servir : LISEZMOI.md.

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

export type Banque = 'volumes' | 'panos' | 'echo' | 'reverbe' | 'macros';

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
    | 'bande' // MiniLab : la bande de droite, tant que la piste choisie est un kit
    | 'shift_pad' // MiniLab : Shift et un pad, 3 à 7 (0 à 2 sont à l'appareil)
    | 'note'; // APC, en mode Note : n est la note à jouer
  readonly n: number;
}

// --- Ce qui sort -----------------------------------------------------------------------------------------

export const EFFETS_DOSES = ['filtre', 'echo', 'reverbe', 'distorsion'] as const;
export type EffetDose = (typeof EFFETS_DOSES)[number];
export const EFFETS_TENUS = ['break', 'roulement', 'gel', 'hachoir', 'bits', 'flanger', 'grains', 'infini'] as const;
export type EffetTenu = (typeof EFFETS_TENUS)[number];

export type Octets = readonly number[];

/** Une lumière, ou l'écran : « cle » dit laquelle, « octets » est le message entier. */
export interface Lumiere {
  readonly cle: string;
  readonly octets: Octets;
}
export type Lumieres = Readonly<Record<NomAppareil, readonly Lumiere[]>>;

// --- Ce que les rôles retiennent ----------------------------------------------------------------------

/** Un fader : ce qu'il règle depuis qu'il l'a repris, et où il l'a mis (null : pas repris). */
export interface Fader {
  readonly place: number | null;
  readonly cible: string;
  readonly pose: number | null;
}
