// TakoTakt Atelier : ce que l'interface voit du reste de l'app. Rien d'autre ne traverse : la
// fenêtre est isolée (contextIsolation, sandbox), et pont.ts ne pose que ceci sur window.atelier.
import type { MessageVersApp, MessageVersMoteur, MsgInconnu } from '../gen/protocole';
import type { CommandeMenu, FenetreMontree } from '../interface/textes/menus';
import type { ReponseVersDs } from '../modele/versDs';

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
  { type: 'bonjour' } | { type: 'au_revoir' } | { type: 'ping' } | { type: 'exporter' } | { type: 'exporter_deroule' }
>;

/**
 * Ce qui arrive à l'app d'un téléphone (S452) ; une app de bureau n'a rien de tel.
 *   « derriere » : elle n'est plus à l'écran, et le système peut la fermer sans prévenir : ce qui est tenu se lâche, ce
 *                  qui doit rester s'écrit.
 *   « devant »   : elle y revient.
 *   « memoire »  : le système manque de mémoire : lâcher ce qui se refait.
 *   « casque »   : le son sort par un casque ou une enceinte sans fil, donc en retard sur le doigt.
 */
export type MomentDeVie = 'devant' | 'derriere' | 'memoire' | 'casque';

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
  /** L'app n'enregistre ni n'exporte sur la carte de la DS ; seul versDs.envoyer() y pose un morceau. */
  | 'carte_ds'
  /** Le dossier ne répond pas (iCloud, un disque du réseau) : le morceau est gardé dans l'app, et ira à sa place dès qu'il
   * répondra (contrats/DOSSIER.md). */
  | 'attend'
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
  /** L'empreinte de ce qui a été lu : la redonner en l'enregistrant, pour ne pas écraser ce qu'un autre appareil y aurait
   * écrit depuis (S650). */
  marque?: string;
}
/** Ce que pèse au plus un fichier de son qu'on pose sur un fût : trois minutes de WAV, dont on garde une minute. */
export const SON_OCTETS_MAX = 32 * 1024 * 1024;
/** Sur le Mac, le sous-dossier de SAMPLES où sont les prises : « Samples/.takotakt/Take.wav ». Un point devant : aucun dossier de
 * l'utilisateur ne porte ce nom-là dans la liste, qui laisse de côté ce qui est caché. */
export const DOSSIER_DES_PRISES = '.takotakt';
/** Un fichier de son : ses octets et son nom, sans dossier. La page n'apprend jamais où il est. */
export interface SonLu {
  nom: string;
  octets: Uint8Array<ArrayBuffer>;
}
/** Ce que le système dit du micro. « refusee » : il ne le redemandera pas, c'est dans ses réglages que cela se change. */
export type PermissionMicro = 'accordee' | 'refusee' | 'a_demander';
/** Les sons à soi, sur un téléphone (S710) : des samples, des boucles, et ce qu'on a fait au Lab. */
export type SorteDeSonAMoi = 'sample' | 'boucle' | 'lab';
export interface SonAMoi {
  /** À redonner tel quel. */
  chemin: string;
  /** Son nom, sans dossier ni extension. */
  nom: string;
  sorte: SorteDeSonAMoi;
  /** Sa dernière modification, en millisecondes depuis 1970. */
  modifie: number;
}
export interface FichierEcrit {
  /** Là où il est : ailleurs que demandé s'il avait changé des deux côtés (« separe »). */
  chemin: string;
  nom: string;
  marque?: string;
  /** Un autre appareil l'avait changé aussi : le sien garde le nom, celui-ci est à côté, au nom de cet appareil. */
  separe?: boolean;
  /** Une coque : le dossier partagé n'a pas répondu, ou n'est plus là. Le morceau est dans celui de l'app, et y continue. */
  replie?: true;
}
/** Un projet à écrire : son nom, sans extension, et le texte de son fichier. */
export interface ProjetAEcrire {
  nom: string;
  texte: string;
}
/** Le projet ouvert, vu de l'app. */
export interface EtatDocument {
  nom: string;
  /** Son fichier ; null : il n'en a pas encore. */
  chemin: string | null;
  /** Il diffère de son fichier, ou n'en a pas et serait perdu. */
  modifie: boolean;
  /** Il s'enregistre seul (la nouvelle fenêtre du Mac) : en fermant, l'app l'écrit sans demander, et ne le dit pas modifié. */
  seul?: boolean;
}
/** Que faire d'un projet non enregistré. */
export type Reponse = 'enregistrer' | 'abandonner' | 'annuler';
export interface Recent {
  chemin: string;
  nom: string;
  /** Il est toujours là. */
  present: boolean;
  /** Sa dernière modification, en millisecondes depuis 1970 ; sans rien : il n'est plus là. */
  modifie?: number;
  /** Il est encore dans iCloud (S651) : il descendra quand on le lira, ce qui peut prendre du temps. */
  pasLa?: true;
}

/** Où est le dossier des morceaux : dans iCloud Drive, que tous les appareils voient, ou dans Documents, sur ce Mac seul. */
export type SorteDeDossier = 'icloud' | 'documents';
/** Un morceau que montre la feuille des morceaux. */
export interface MorceauDuDossier {
  chemin: string;
  nom: string;
  /** Sa dernière modification, en millisecondes depuis 1970. */
  modifie: number;
  /** Dans le dossier des morceaux ; faux : il vit ailleurs, et y reste. */
  dedans: boolean;
  /** Le nom du dossier où il est. */
  ou: string;
  /** Il est sur ce Mac ; faux : encore dans iCloud, il descendra quand on le lira. */
  la: boolean;
  /** Quand la version d'avant a été écrite ; null : il n'y en a pas. */
  avant: number | null;
}
export interface EtatDuDossier {
  sorte: SorteDeDossier;
  /** macOS n'a pas laissé l'app entrer dans iCloud Drive. */
  refuse: boolean;
  /** Du plus récent au plus ancien. */
  morceaux: MorceauDuDossier[];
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
  /** Les sons du Lab qu'il nomme (takotakt/sons/ de la carte), par leur nom ; celui qu'on n'a pas trouvé n'y est pas. */
  sons?: Record<string, Uint8Array>;
}

/** Les deux écrans de la DS pour un projet. */
export interface ApercuDs {
  /**
   * Un PNG de 512 × 780, en « data: » : l'écran du haut (512 × 384), 12 lignes noires, l'écran du bas.
   * Pour la démo, c'est la capture de l'essai d'interface de la DS.
   */
  image: string;
}

/** Le Wi-Fi : l'app écoute-t-elle les DS du réseau, et ce qu'elles envoient. */
export interface EtatWifi {
  /** « pris » : une autre app tient déjà le port ; « refuse » : macOS ne laisse pas l'app toucher au réseau local. */
  readonly ecoute: 'non' | 'oui' | 'pris' | 'refuse';
  /** Les adresses de ce Mac, pour une DS qui ne le trouverait pas seule. */
  readonly adresses: readonly string[];
  /** Le morceau qui arrive ; « part » : de 0 à 1. */
  readonly arrive: { readonly morceau: string; readonly console: string; readonly part: number } | null;
  /** Comment a fini le dernier ; « n » change à chaque fois. « illisible » : il vient d'une DS plus récente que l'app. */
  readonly fini: {
    readonly n: number;
    readonly morceau: string;
    readonly console: string;
    readonly comment: 'recu' | 'illisible' | 'coupe';
    /** Son fichier, dans la liste que rend recus(). */
    readonly chemin: string;
  } | null;
}

// --- Vers la DS (S652) ------------------------------------------------------------------------------

/** Où un morceau peut partir : la carte d'une DS branchée au Mac, ou une DS du réseau qui attend un morceau. Elle ne paraît que
 * tant que son utilisateur l'a demandé sur elle : le Mac ne la cherche pas, et n'écrit à aucune autre. */
export interface DestinationDs {
  /** Le même tant qu'elle est là ; à redonner tel quel. */
  readonly id: string;
  readonly sorte: 'carte' | 'console';
  /** Le nom du volume, ou celui que porte la console. */
  readonly nom: string;
  /** La version des projets que lit cette console, qui le dit en attendant ; absent : une carte n'en dit rien. */
  readonly lit?: number;
}
/** Comment un envoi a fini. */
export type FinVersDs =
  | {
      readonly ok: true;
      /** Son nom là-bas, sans extension. Un autre morceau y portait le sien : celui-ci en a pris un libre (« moon_2 »). */
      readonly fichier: string;
    }
  | {
      readonly ok: false;
      readonly raison: RaisonVersDs;
      /** Pour le journal, pas pour l'écran. */ readonly detail: string;
    };
/**
 * Pourquoi rien n'est arrivé ; la carte est alors comme avant.
 * « partie » : la carte retirée, la console éteinte ou qui n'attend plus ; « pleine » : plus de place ; « protegee » : on ne peut
 * pas y écrire ; « refuse » : cette DS ne sait pas lire ce morceau, ou n'en a pas la mémoire ; « arret » : arreter() ;
 * « occupe » : un envoi se fait déjà ; « oublie » : ce morceau préparé n'est plus là, le préparer de nouveau ; « moteur » : le
 * reste, avec « detail ».
 */
export type RaisonVersDs = 'partie' | 'pleine' | 'protegee' | 'refuse' | 'arret' | 'occupe' | 'oublie' | 'moteur';
/** Où l'on en est. */
export interface EtatVersDs {
  /** Peut-on trouver une DS par le Wi-Fi ? Comme EtatWifi.ecoute. « non » : on n'a pas cherché. */
  readonly ecoute: EtatWifi['ecoute'];
  /** Les cartes d'abord, puis les consoles ; elles vont et viennent. */
  readonly destinations: readonly DestinationDs[];
  /** L'envoi qui se fait ; « part » : de 0 à 1. À 1, elle vérifie et range. */
  readonly envoi: { readonly vers: DestinationDs; readonly part: number } | null;
}
/** Un morceau prêt à partir : écrit par le moteur, il attend. */
export interface PretPourLaDs {
  /** À redonner à envoyer(). Il ne vaut que jusqu'au suivant. */
  readonly pret: string;
  /** Ce que le moteur a fait de chaque bras : de combien un son s'écarte, ce qui part en sample. */
  readonly reponse: ReponseVersDs;
  /** Ce qui partira, en octets. */
  readonly octets: number;
}

/** L'écran de l'iPad (src/aquarium/) : l'app le sert-elle, à quelles adresses, et combien la regardent. */
export interface EtatAquarium {
  /** « pris » : tous ses ports le sont ; « refuse » : macOS ne laisse pas l'app écouter. */
  readonly ecoute: 'non' | 'oui' | 'pris' | 'refuse';
  /** Le nom du Mac d'abord, puis ses adresses, chacun avec son port. */
  readonly adresses: readonly string[];
  readonly ecrans: number;
  /** Change quand un écran arrive, ou a manqué quelque chose : il faut tout redire. */
  readonly neuf: number;
}
/** Ce que dit l'iPad : on l'a touché, ou ce dessin a échoué chez lui. */
export type ReponseDeLIPad =
  { readonly quoi: 'suivante' } | { readonly quoi: 'refus'; readonly ecran: string; readonly raison: string };

/** Ce que l'extension d'un fichier donné par macOS dit de lui. */
export type SorteRecue = 'atelier' | 'sds' | 'autre';
/** Un fichier donné par macOS : un projet, lu ; un `.sds`, seul dans sa liste, que importer() sait lire. */
export type FichierRecu = ({ sorte: 'atelier' } & FichierLu) | { sorte: 'sds'; dossier: DossierSds };

/** L'export en WAV : le message « exporter », ou « exporter_deroule », moins le chemin, que l'app demande elle-même ou
 * qu'elle a donné. */
export interface DemandeExport {
  /** Le nom proposé, sans extension. */
  nom: string;
  /** 0 : le morceau ; 1 : les pistes séparées, dans un dossier. */
  quoi: 0 | 1;
  /** Un code de textes/exporter.ts (« formats ») : 0 : 24 bits ; 1 : 32 bits flottants ; 2 : 16 bits. */
  format: number;
  frequence: number;
  /** Ne sert pas au déroulé. */
  mesures: number;
  /** Le morceau entier, scène après scène (exporter_deroule). */
  deroule?: boolean;
  /** Un chemin que destination() a donné ; sans lui, l'app le demande. */
  chemin?: string;
  /** Les noms que prendront les fichiers des pistes, une fois écrits (quoi 1). Sans eux, ceux du moteur. */
  noms?: readonly NomDeFichier[];
}

/** Le nom d'un fichier des pistes, sans extension, pour la tranche dont le moteur écrit le son. */
export interface NomDeFichier {
  tranche: number;
  nom: string;
}

/** Où iraient les fichiers d'un export. */
export interface DemandeDestination {
  /** Le nom proposé, sans extension. */
  nom: string;
  /** 0 : un fichier ; 1 : le dossier des pistes. */
  quoi: 0 | 1;
  /** Le demande d'abord par une boîte de dialogue. */
  changer: boolean;
}

/** Ce que TakoTakt Lab sait tirer d'un sample (S752). */
export type TypeCuit = 'pluck' | 'talk' | 'pad' | 'tape';
/** Le .son qu'il écrit, et ce que le moteur en relit (contrats/IMPORT.md, « Un son du Lab seul »). */
export interface SonCuit {
  octets: Uint8Array<ArrayBuffer>;
  relu: unknown;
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
    /** Lit un projet déjà ouvert ou récent sans l'ouvrir : l'ordre des récents n'en change pas. */
    regarder(chemin: string): Promise<Resultat<FichierLu>>;
    /** Demande des fichiers de son et les lit, un par fût au plus : « Load a sample… » (S322). « laisses » : combien ont été
     * choisis en trop, et pas lus. */
    ouvrirSons(): Promise<Resultat<{ sons: SonLu[]; laisses: number }>>;
    /** Écrit un projet là où il a été ouvert ou enregistré. « marque » : celle de ce qu'il remplace (FichierLu, FichierEcrit) ;
     * changé ailleurs depuis, il va à côté (« separe »). */
    enregistrer(chemin: string, texte: string, marque?: string): Promise<Resultat<FichierEcrit>>;
    /** Demande où écrire, puis écrit. « nom » : celui proposé, sans extension. */
    enregistrerSous(nom: string, texte: string): Promise<Resultat<FichierEcrit>>;
    /**
     * Demande un dossier, et y écrit chaque projet sous son nom. Aucun fichier n'y est remplacé : un
     * nom déjà pris devient « Démo 2 ». Au premier échec, ceux d'avant restent écrits.
     */
    enregistrerTous(
      projets: readonly ProjetAEcrire[],
    ): Promise<Resultat<{ dossier: string; fichiers: FichierEcrit[] }>>;
    /** Les derniers projets, le plus récent d'abord. */
    recents(): Promise<Recent[]>;
    oublierRecents(): Promise<void>;
    /** Demande où écrire le WAV (ou le dossier des pistes) si la demande ne le dit pas, et l'ordonne au moteur : la
     * suite par export_avance et export_fini. */
    exporter(demande: DemandeExport): Promise<Resultat<{ chemin: string }>>;
    /** Où iraient les fichiers : dans « TakoTakt » de Musique, sous un nom libre, ou là qu'on le choisit. N'écrit rien. */
    destination(demande: DemandeDestination): Promise<Resultat<{ chemin: string }>>;
    /**
     * Prend le fichier que macOS a donné (un double-clic dans le Finder), s'il y en a un : seulement sa sorte. La
     * page ne dit jamais lequel. null : aucun, ou une boîte de dialogue est ouverte (l'app préviendra après elle).
     */
    prendreRecu(): Promise<SorteRecue | null>;
    /** Lit le fichier qu'on vient de prendre, une fois ; sans cet appel, il est oublié. */
    lireRecu(): Promise<Resultat<FichierRecu>>;
    /** Appelle « suite » quand un fichier attend ; rend de quoi ne plus suivre. */
    suivreRecus(suite: () => void): () => void;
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
    /** Les écrans de la DS pour le fichier qu'a rendu importer(), sans rien changer au moteur qui joue. */
    apercu(sds: Uint8Array): Promise<Resultat<ApercuDs>>;
    /** Écoute ce que les DS du réseau envoient, ou cesse. La première fois, macOS demande l'accès au réseau local. */
    ecouterLeWifi(oui: boolean): Promise<EtatWifi>;
    /** Appelle « suite » à chaque changement : l'écoute, ce qui arrive, ce qui est arrivé. */
    suivreLeWifi(suite: (etat: EtatWifi) => void): () => void;
    /** Les morceaux arrivés par le Wi-Fi, comme ceux d'une carte. */
    recus(): Promise<DossierSds>;
  };
  /**
   * Envoyer un morceau à la DS. Absent là où il n'y en a pas : un téléphone.
   *
   * L'ordre d'un écran : `versDs(projet, choix)` (modele/versDs.ts) dit tout de suite ce qui se perd, sans rien demander ici, et
   * se refait à chaque bras qu'on change ; `chercher(true)` à l'ouverture, et `suivre` pour les destinations ; quand
   * l'utilisateur a choisi où, `preparer(demande)` (jusqu'à dix secondes quand il y a des sons à chercher), puis `envoyer`.
   */
  versDs?: {
    /** Cherche où envoyer, ou cesse ; rend où l'on en est. La première fois, macOS demande l'accès au réseau local, et au volume. */
    chercher(oui: boolean): Promise<EtatVersDs>;
    /** Appelle « suite » à chaque changement : une destination qui vient ou s'en va, l'envoi qui avance. */
    suivre(suite: (etat: EtatVersDs) => void): () => void;
    /** Fait écrire le morceau par le moteur, sur le Mac. « demande » : celle de versDs(). « lourd » : même allégés, ses samples ne
     * tiennent pas dans une DS, il faut lui ôter un bras. */
    preparer(
      demande: string,
    ): Promise<({ ok: true } & PretPourLaDs) | { ok: false; raison: 'lourd' | 'moteur'; detail: string }>;
    /** L'envoie là, et répond quand c'est fini. Rien n'y est jamais remplacé. */
    envoyer(pret: string, vers: string): Promise<FinVersDs>;
    /** Arrête celui qui se fait : envoyer() rend « arret ». */
    arreter(): void;
  };
  /** L'écran de l'iPad. */
  aquarium: {
    /** Le sert sur le Wi-Fi, ou cesse. La première fois, macOS demande si l'app peut recevoir des connexions. */
    ecouter(oui: boolean): Promise<EtatAquarium>;
    /** Une nouvelle, déjà écrite ; « tout » : le morceau y est. */
    dire(nouvelle: string, tout: boolean): void;
    suivre(suite: (etat: EtatAquarium) => void): () => void;
    entendre(suite: (r: ReponseDeLIPad) => void): () => void;
  };
  /** Le projet ouvert, pour ce que macOS en montre et pour ne pas le perdre en fermant. */
  document: {
    /** Où il en est, à chaque changement. */
    dire(etat: EtatDocument): void;
    /** Il n'est pas enregistré, et un autre va prendre sa place : demande quoi en faire. */
    quoiFaire(): Promise<Reponse>;
    /**
     * L'app se ferme et l'utilisateur veut enregistrer d'abord : « enregistrer » le fait, et rend vrai
     * si c'est écrit. Faux : l'app reste ouverte. Rend de quoi ne plus suivre.
     */
    suivreFermeture(enregistrer: () => Promise<boolean>): () => void;
  };
  /**
   * Les morceaux du dossier de l'app, là où l'app a le sien (une coque : l'iPhone, l'iPad). Sur le Mac, c'est le Finder
   * qui renomme, recopie et jette : le pont d'Electron n'en a pas. « chemin » : celui d'un morceau des récents.
   */
  morceaux?: {
    /** Tous ceux du dossier, le dernier ouvert ou écrit d'abord, puis du plus récent au plus ancien. */
    lister(): Promise<Recent[]>;
    /** Lui donne ce nom (sans extension), s'il est libre ; sinon le nom libre d'après (« Song 2 »). Rend où il est. */
    renommer(chemin: string, nom: string): Promise<Resultat<FichierEcrit>>;
    /** En fait une copie, sous le nom libre d'après le sien. */
    dupliquer(chemin: string): Promise<Resultat<FichierEcrit>>;
    /** Le retire pour de bon : à ne faire qu'après l'avoir demandé. */
    retirer(chemin: string): Promise<Resultat<object>>;
    /** La feuille de partage du système, pour ce morceau. */
    partager(chemin: string): Promise<Resultat<object>>;
    /**
     * Le dossier que les appareils partagent (S651) : « TakoTakt » d'iCloud Drive, où le Mac range ses morceaux. Choisi une
     * fois ; ses morceaux sont alors dans la liste avec ceux de l'app, et un morceau neuf y va. Ceux de l'app y restent.
     */
    commun: {
      /** Son nom ; null : on n'en a pas choisi. « perdu » : il n'est plus là, il faut le choisir de nouveau. */
      ou(): Promise<{ nom: string; perdu: boolean } | null>;
      /** Le sélecteur du système. Refermé sans rien choisir (« annule »), celui d'avant reste. */
      choisir(): Promise<Resultat<{ nom: string }>>;
      /** Ne plus s'en servir : ses morceaux y restent, et sortent de la liste. */
      oublier(): Promise<Resultat<object>>;
    };
    /** Ce morceau, s'il a changé ailleurs depuis cette marque ; null : non. */
    relire(chemin: string, marque: string): Promise<Resultat<{ lu: FichierLu | null }>>;
    /** Appelle « suite » quand un morceau a pu changer ailleurs ; rend de quoi ne plus suivre. */
    suivre(suite: () => void): () => void;
  };
  /**
   * Les calculs de TakoTakt Lab (S752), sur le Mac ; absent d'une coque : l'iPhone porte le Lab entier (sons.ouvrirLeLab).
   * « wav » s'importe sous ce nom, comme dans le Lab ; une prise trop courte échoue avec le détail « short ».
   */
  lab?: {
    cuire(type: TypeCuit, nom: string, wav: Uint8Array): Promise<Resultat<SonCuit>>;
  };
  /**
   * Les sons à soi (S710). Dans une coque : « Samples » et « Loops » du dossier de l'app, que Fichiers montre et où l'on peut
   * aussi en poser soi-même, et ceux du Lab. Sur le Mac : des dossiers que l'utilisateur choisit, lus sur place et jamais
   * écrits (principal/sons.ts). Un faux pont n'en a pas.
   */
  sons?: {
    /** Tous, par sorte puis par nom. Rien n'est lu. */
    lister(): Promise<SonAMoi[]>;
    /** Dans une coque : le sélecteur du système, plusieurs fichiers à la fois ; chacun entre en copie, et rend ceux qu'on
     * vient de choisir. Sur le Mac : choisit le dossier de cette sorte, et rend ce qu'il contient. */
    importer(sorte: SorteDeSonAMoi): Promise<Resultat<{ sons: SonAMoi[] }>>;
    lire(chemin: string): Promise<Resultat<{ octets: Uint8Array<ArrayBuffer> }>>;
    /** L'ôte du dossier pour de bon. Le Mac refuse : ces dossiers ne sont pas à l'app. */
    retirer(chemin: string): Promise<Resultat<object>>;
    /** Un son du Lab : son fichier, et ce que le moteur dit de son patch (contrats/IMPORT.md, « Un son du Lab seul »). */
    lireDuLab(chemin: string): Promise<Resultat<{ octets: Uint8Array<ArrayBuffer>; relu: unknown }>>;
    /** Ouvre TakoTakt Lab par-dessus la page, et répond quand on en revient. « refuse » : cette app ne le porte pas. */
    ouvrirLeLab(): Promise<Resultat<object>>;
    /**
     * Range un WAV parmi les sons à soi, sous ce nom ou, s'il est pris, le suivant de libre (« Bass 2 »), et rend le son tel
     * que lister() le dirait : une prise de l'entrée (etat/entree.svelte.ts). Dans une coque, dans le dossier de sa sorte ;
     * sur le Mac, dans Musique/TakoTakt/Samples, puisque les dossiers de l'utilisateur ne s'écrivent pas. Jamais par-dessus
     * un fichier. Pas pour « lab ».
     */
    ranger(sorte: SorteDeSonAMoi, nom: string, wav: Uint8Array): Promise<Resultat<{ son: SonAMoi }>>;
  };
  /** La permission d'écouter le micro, ou toute entrée son : c'est la même pour le système. Absent : rien à demander. */
  micro?: {
    /** Où elle en est, sans rien demander. */
    permission(): Promise<PermissionMicro>;
    /** Le système pose sa question à l'utilisateur, une fois dans la vie de l'app ; rend sa réponse, ou celle d'avant. */
    demander(): Promise<PermissionMicro>;
  };
  /** Les morceaux et leur dossier (S650), que l'app tient elle-même : « TakoTakt » d'iCloud Drive, ou de Documents. Un
   * faux pont, et une coque, n'en ont pas. */
  dossier?: {
    /** Ce qu'il contient, et les derniers morceaux ouverts ailleurs. Le fait s'il manque. Rien n'est lu. */
    lister(): Promise<Resultat<EtatDuDossier>>;
    /** Range un morceau neuf, sous le nom libre d'après le sien (« Techno 2 »). */
    ranger(nom: string, texte: string): Promise<Resultat<FichierEcrit>>;
    /** Ce morceau, s'il a changé ailleurs depuis cette marque ; null : non. */
    relire(chemin: string, marque: string): Promise<Resultat<{ lu: FichierLu | null }>>;
    /** Garde ce texte comme version d'avant : l'app va en montrer un autre, venu d'ailleurs. */
    garderAvant(chemin: string, texte: string): Promise<void>;
    /** Remet la version d'avant ; celle d'aujourd'hui prend sa place. */
    revenir(chemin: string): Promise<Resultat<FichierLu>>;
    renommer(chemin: string, nom: string): Promise<Resultat<FichierEcrit>>;
    /** En fait une copie, à côté. */
    copier(chemin: string): Promise<Resultat<FichierEcrit>>;
    /** À la corbeille du système : jamais effacé. */
    jeter(chemin: string): Promise<Resultat<object>>;
    /** Appelle « suite » quand quelque chose y a bougé ; rend de quoi ne plus suivre. */
    suivre(suite: () => void): () => void;
  };
  /** Ce que le menu de macOS demande à la fenêtre. Un faux pont (FauxPont) n'en a pas. */
  menu?: {
    suivre(suite: (commande: CommandeMenu) => void): () => void;
    /** Laquelle des deux fenêtres on voit : le menu la coche, et propose ce qu'elle sait faire (S601). */
    montrer?(fenetre: FenetreMontree): void;
    /** Celle qui s'ouvre tant qu'on n'a rien choisi. Sans rien (un faux pont, une coque) : celle d'avant. */
    readonly dOffice?: 'neuve' | 'classique';
    /** Le tour en six gestes part-il de lui-même au premier lancement ? Sans rien (un faux pont, une coque) : non. */
    readonly tour?: boolean;
  };
  /** Une vibration courte sous le doigt. Le Mac n'en a pas : absent, rien ne se passe. */
  vibrer?(): void;
  /** Ce qui arrive à l'app (S452) : absent sur le Mac. Un appel, l'écran verrouillé n'y sont pas : le moteur et la coque
   * s'en occupent sans la page, qui voit la lecture s'arrêter ou repartir comme d'habitude (« position »). */
  vie?: {
    /** Appelle « suite » à chaque moment ; rend de quoi ne plus suivre. Un casque sans fil déjà là se dit aussitôt. */
    suivre(suite: (moment: MomentDeVie) => void): () => void;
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
  fichiersRegarder: 'fichiers:regarder',
  fichiersOuvrirSons: 'fichiers:ouvrir-sons',
  fichiersEnregistrer: 'fichiers:enregistrer',
  fichiersEnregistrerSous: 'fichiers:enregistrer-sous',
  fichiersEnregistrerTous: 'fichiers:enregistrer-tous',
  fichiersRecents: 'fichiers:recents',
  fichiersOublierRecents: 'fichiers:oublier-recents',
  fichiersExporter: 'fichiers:exporter',
  fichiersDestination: 'fichiers:destination',
  fichiersPrendreRecu: 'fichiers:prendre-recu',
  fichiersLireRecu: 'fichiers:lire-recu',
  fichiersAttend: 'fichiers:attend',
  dossierLister: 'dossier:lister',
  dossierRanger: 'dossier:ranger',
  dossierRelire: 'dossier:relire',
  dossierGarderAvant: 'dossier:garder-avant',
  dossierRevenir: 'dossier:revenir',
  dossierRenommer: 'dossier:renommer',
  dossierCopier: 'dossier:copier',
  dossierJeter: 'dossier:jeter',
  dossierChange: 'dossier:change',
  dsCartes: 'ds:cartes',
  dsCartesChangent: 'ds:cartes-changent',
  dsChoisirDossier: 'ds:choisir-dossier',
  dsImporter: 'ds:importer',
  dsApercu: 'ds:apercu',
  labCuire: 'lab:cuire',
  dsEcouterLeWifi: 'ds:ecouter-le-wifi',
  dsWifiChange: 'ds:wifi-change',
  dsRecus: 'ds:recus',
  versDsChercher: 'vers-ds:chercher',
  versDsChange: 'vers-ds:change',
  versDsPreparer: 'vers-ds:preparer',
  versDsEnvoyer: 'vers-ds:envoyer',
  versDsArreter: 'vers-ds:arreter',
  aquariumEcouter: 'aquarium:ecouter',
  aquariumDire: 'aquarium:dire',
  aquariumChange: 'aquarium:change',
  aquariumRepond: 'aquarium:repond',
  sonsLister: 'sons:lister',
  sonsImporter: 'sons:importer',
  sonsLire: 'sons:lire',
  sonsRetirer: 'sons:retirer',
  sonsDuLab: 'sons:du-lab',
  sonsLab: 'sons:lab',
  sonsRanger: 'sons:ranger',
  microPermission: 'micro:permission',
  microDemander: 'micro:demander',
  documentDire: 'document:dire',
  documentQuoiFaire: 'document:quoi-faire',
  documentEnregistrer: 'document:enregistrer',
  documentEnregistre: 'document:enregistre',
  interfacePrete: 'interface:prete',
  menuCommande: 'menu:commande',
  menuMontrer: 'menu:montrer',
} as const;

declare global {
  interface Window {
    atelier: Pont;
  }
}
