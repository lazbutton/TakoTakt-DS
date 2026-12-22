// TakoTakt Atelier : ce que l'interface voit du reste de l'app. Rien d'autre ne traverse : la
// fenêtre est isolée (contextIsolation, sandbox), et pont.ts ne pose que ceci sur window.atelier.
import type { MessageVersApp, MessageVersMoteur, MsgInconnu } from '../gen/protocole';

/** Ce qui a fait tomber le moteur. Les mots pour le dire : interface/textes/coque.ts. */
export type RaisonMoteur =
  /** Son programme manque ou ne se lance pas. */
  | 'introuvable'
  /** Il s'est arrêté de lui-même, ou on l'a tué. */
  | 'arrete'
  /** Il ne répondait plus : l'app l'a tué. */
  | 'muet'
  /** Il s'est lancé, mais n'a pas dit bonjour à temps. */
  | 'depart'
  /** Il a fermé sa prise, ou envoyé une trame illisible. */
  | 'protocole';

/**
 * Où en est le moteur sonore. « lancement » compte les moteurs lancés depuis l'ouverture de l'app :
 * un nombre nouveau, c'est un moteur vide, à qui il faut redonner tout le projet.
 */
export type EtatMoteur =
  /** Le premier lancement est en cours. */
  | { etat: 'attente' }
  /** Il répond. « apres » : ce qui a fait tomber celui d'avant (null : rien, ou c'est loin). */
  | { etat: 'pret'; version: string; reglages: number; lancement: number; apres: RaisonMoteur | null }
  /** Il ne répond plus. Il peut revenir (« pret », même lancement) ; sinon l'app le tue et le relance. */
  | { etat: 'muet'; lancement: number }
  /** Il est tombé, l'app le relance. « essai » : 1 pour la première relance. */
  | { etat: 'relance'; raison: RaisonMoteur; essai: number }
  /** L'app a renoncé ; « relancer » recommence. « detail » : ce qu'il a dit en tombant, pour le journal. */
  | { etat: 'absent'; raison: RaisonMoteur; detail: string };

/** Ce que l'interface peut dire au moteur. Le bonjour, l'au revoir, les pings et l'export passent par l'app. */
export type MessageDeLInterface = Exclude<
  MessageVersMoteur,
  { type: 'bonjour' } | { type: 'au_revoir' } | { type: 'ping' } | { type: 'exporter' }
>;

/** Ce que l'interface reçoit du moteur. */
export type MessageDuMoteur = Exclude<MessageVersApp, { type: 'bonjour_retour' } | { type: 'pong' }> | MsgInconnu;

/** Pourquoi une demande n'a pas abouti. Les mots pour le dire : interface/textes/coque.ts. */
export type RaisonFichier =
  /** L'utilisateur a refermé la boîte de dialogue. */
  | 'annule'
  /** Le fichier ou le volume n'est plus là (une carte retirée). */
  | 'absent'
  /** macOS refuse l'accès. */
  | 'interdit'
  /** Le fichier dépasse ce que l'app lit. */
  | 'trop_grand'
  /** La lecture a échoué en route. */
  | 'lecture'
  /** L'écriture a échoué ; le fichier d'avant est intact. */
  | 'ecriture'
  /** L'app n'écrit jamais sur la carte de la DS. */
  | 'carte_ds'
  /** Le moteur ne s'est pas lancé pour lire ce fichier, ou n'a pas répondu à temps. */
  | 'moteur'
  /** Le moteur a refusé ce fichier : ce n'est pas un projet de la DS qu'il sait lire. */
  | 'illisible'
  /** Une demande que l'app n'accepte pas (un chemin qu'elle n'a pas donné). */
  | 'refuse';

export interface Echec {
  ok: false;
  raison: RaisonFichier;
  /** Pour le journal, pas pour l'écran. */
  detail: string;
}
export type Resultat<T> = ({ ok: true } & T) | Echec;

/** Un projet `.atelier` : l'app en donne le texte, modele/ le lit. */
export interface FichierLu {
  chemin: string;
  /** Son nom, sans dossier ni extension. */
  nom: string;
  texte: string;
}
export interface FichierEcrit {
  chemin: string;
  nom: string;
}
export interface Recent {
  chemin: string;
  nom: string;
  /** Il est toujours là. */
  present: boolean;
}

/** Un `.sds` trouvé dans un dossier. */
export interface FichierSds {
  chemin: string;
  /** Son nom, sans dossier ni extension. */
  nom: string;
  taille: number;
  /** Sa dernière modification, en millisecondes depuis 1970. */
  modifie: number;
}
/** Un dossier de projets de la DS : celui d'une carte, ou un dossier choisi. */
export interface DossierSds {
  /** Le nom du volume, ou du dossier. */
  nom: string;
  chemin: string;
  fichiers: FichierSds[];
}
/** Un projet de la DS relu par le moteur. */
export interface ImportSds {
  /** Le JSON de `atelier-moteur --importer` (mac/contrats/IMPORT.md), tel quel : modele/ le lit. */
  projet: unknown;
  /** Le fichier lui-même, pour le message ds_projet et pour le garder dans le projet. */
  sds: Uint8Array;
}

/** L'export en WAV : le message « exporter », moins le chemin, que l'app demande elle-même. */
export interface DemandeExport {
  /** Le nom proposé, sans extension. */
  nom: string;
  /** 0 : le morceau ; 1 : les pistes séparées, dans un dossier. */
  quoi: 0 | 1;
  /** 0 : 24 bits ; 1 : 32 bits flottants. */
  format: 0 | 1;
  frequence: number;
  mesures: number;
}

export interface Pont {
  moteur: {
    /** L'état du moteur, maintenant. */
    etat(): Promise<EtatMoteur>;
    /** Appelle « suite » à chaque changement d'état ; rend de quoi ne plus suivre. */
    suivre(suite: (etat: EtatMoteur) => void): () => void;
    /**
     * Envoie un lot de messages au moteur de ce lancement ; un lot pour un moteur tombé est jeté.
     * Rend ce qui a été refusé (un champ qui manque, un nombre hors de son type…), vide si tout va.
     * L'interface passe par le magasin (etat/), qui regroupe ses envois.
     */
    envoyer(lancement: number, lot: readonly MessageDeLInterface[]): Promise<string[]>;
    /** Appelle « suite » avec ce que dit le moteur, par lots ; rend de quoi ne plus suivre. */
    recevoir(suite: (lot: MessageDuMoteur[]) => void): () => void;
    /** Relance un moteur auquel l'app a renoncé (« absent »). */
    relancer(): void;
  };
  fichiers: {
    /** Demande un `.atelier` et le lit. */
    ouvrir(): Promise<Resultat<FichierLu>>;
    /** Relit un projet déjà ouvert ou récent. */
    rouvrir(chemin: string): Promise<Resultat<FichierLu>>;
    /** Écrit un projet là où il a été ouvert ou enregistré. */
    enregistrer(chemin: string, texte: string): Promise<Resultat<FichierEcrit>>;
    /** Demande où écrire, puis écrit. « nom » : celui proposé, sans extension. */
    enregistrerSous(nom: string, texte: string): Promise<Resultat<FichierEcrit>>;
    /** Les derniers projets, le plus récent d'abord. */
    recents(): Promise<Recent[]>;
    oublierRecents(): Promise<void>;
    /** Demande où écrire le WAV (ou le dossier des pistes), et l'ordonne au moteur : la suite par export_avance et export_fini. */
    exporter(demande: DemandeExport): Promise<Resultat<{ chemin: string }>>;
  };
  /** Les projets de la DS, en lecture seule. */
  ds: {
    /** Les cartes branchées, et leurs projets. La première fois, macOS peut demander l'accès au volume. */
    cartes(): Promise<DossierSds[]>;
    /** Appelle « suite » quand un volume arrive ou part : à elle de redemander les cartes. */
    suivreCartes(suite: () => void): () => void;
    /** Demande un dossier, et rend ses `.sds`. */
    choisirDossier(): Promise<Resultat<{ dossier: DossierSds }>>;
    /** Lit un `.sds` d'une liste donnée par cartes() ou choisirDossier(), et le fait relire par le moteur. */
    importer(chemin: string): Promise<Resultat<ImportSds>>;
  };
  /** L'interface est dessinée (les polices sont là). */
  prete(): void;
}

/** Les canaux entre la fenêtre et le processus principal. */
export const CANAUX = {
  moteurEtat: 'moteur:etat',
  moteurChange: 'moteur:change',
  moteurEnvoyer: 'moteur:envoyer',
  moteurRecu: 'moteur:recu',
  moteurRelancer: 'moteur:relancer',
  fichiersOuvrir: 'fichiers:ouvrir',
  fichiersRouvrir: 'fichiers:rouvrir',
  fichiersEnregistrer: 'fichiers:enregistrer',
  fichiersEnregistrerSous: 'fichiers:enregistrer-sous',
  fichiersRecents: 'fichiers:recents',
  fichiersOublierRecents: 'fichiers:oublier-recents',
  fichiersExporter: 'fichiers:exporter',
  dsCartes: 'ds:cartes',
  dsCartesChangent: 'ds:cartes-changent',
  dsChoisirDossier: 'ds:choisir-dossier',
  dsImporter: 'ds:importer',
  interfacePrete: 'interface:prete',
} as const;

declare global {
  interface Window {
    atelier: Pont;
  }
}
