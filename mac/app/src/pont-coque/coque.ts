// TakoTakt Atelier : ce qu'une coque donne à la page, et rien de plus. Une coque est l'app d'un système autour de la
// page : celle de l'iPhone (mac/iphone/), celle des essais sur le Mac (essais/app/coque-essai.ts), une autre demain.
// Au-dessus de ces quatre choses, pont-coque/ fournit à l'interface le même Pont qu'Electron (pont/api.ts) :
//
//   tuyau    des octets vers le moteur, et ceux qu'il rend
//   dossier  lire et écrire dans le dossier de l'app
//   commun   le dossier que les appareils partagent, si l'on en a choisi un (S651)
//   systeme  demander un fichier à l'utilisateur, lui en proposer un, partager, vibrer ; le fichier qu'une autre app donne
//   vie      l'app devant, derrière, la mémoire basse, un casque sans fil ; le nom que montre l'écran verrouillé
//   moteur   ce que le moteur sait faire hors du tuyau : relire un projet de la DS (S411)
//
// Ce fichier dit tout ce qu'une coque doit savoir : la première moitié pour qui l'écrit dans la page (TypeScript), la
// seconde, « Le fil », pour qui l'écrit dans le système (Swift, Kotlin…) et ne voit passer que du texte.
//
// Trois règles valent partout :
//   - Rien ne lève. Ce qui peut échouer rend { ok: false, raison, detail } (Resultat, de pont/api.ts) ; « detail » va au
//     journal, jamais à l'écran. Une demande qu'une coque ne sait pas encore servir répond « refuse » : la page le lit
//     sans planter.
//   - La page n'apprend jamais un chemin de la machine : un fichier est un nom dans le dossier de l'app, ou des octets.
//   - La coque ne dit rien que la page n'ait demandé d'entendre (tuyau.ouvrir, vie.suivre, systeme.suivre).
import type { MomentDeVie, PermissionMicro, Resultat } from '../pont/api';

export type { MomentDeVie } from '../pont/api';

/** Ce qu'une plateforme donne à la page. */
export interface Coque {
  readonly tuyau: Tuyau;
  readonly dossier: Dossier;
  readonly commun: DossierCommun;
  readonly systeme: Systeme;
  readonly vie: Vie;
  readonly moteur: OutilsDuMoteur;
}

// ---- Le tuyau ---------------------------------------------------------------------------------------------------

/**
 * Le moteur est au bout : un programme à part (la coque d'essai), ou une bibliothèque dans l'app (atelier_lancer, sur
 * un bout d'un socketpair). La coque ne lit pas ce qui passe : le protocole (le bonjour, les pings, les trames) est à
 * pont-coque. Elle ne dit donc jamais bonjour elle-même.
 */
export interface Tuyau {
  /**
   * Donne un moteur NEUF au bout du tuyau : vide, sans projet, qui attend un bonjour pour premiers octets.
   *   - Chaque appel vaut un autre moteur. Celui d'avant, s'il est encore là (muet, ou la page le rend), est arrêté
   *     d'abord : une fois la réponse rendue, plus un octet de lui n'arrive, et « ferme » ne sera pas appelé pour lui.
   *   - « secret » : ce que le bonjour doit porter. Vide quand le moteur vit dans l'app (rien d'autre ne peut tenir
   *     l'autre bout) ; celui que le lanceur a écrit au moteur quand c'est un programme (la coque d'essai).
   *   - Échec : la coque n'a pas pu le lancer. pont-coque dit alors le moteur « absent », jusqu'à « relancer ».
   * pont-coque attend la réponse avant d'en redemander un. Si elle tarde plus de quinze secondes, il la tient pour
   * perdue et redemande : les réponses se rendent dans l'ordre des demandes, et seule la dernière compte.
   */
  ouvrir(): Promise<{ ok: true; secret: string } | { ok: false; detail: string }>;
  /**
   * Écrit ces octets au moteur. Tout arrive, dans l'ordre, une fois ; rien n'est rendu, et la page n'attend pas.
   * Sans moteur au bout (avant « ouvrir », après « ferme »), ils sont jetés sans rien dire.
   * pont-coque écrit un lot entier par appel (des trames entières, 60 lots par seconde au plus ; un projet qui porte
   * des samples fait un lot de plusieurs méga-octets).
   */
  ecrire(octets: Uint8Array): void;
  /**
   * Pose ce qui écoute le moteur ; rend de quoi ne plus écouter. Une seule écoute à la fois (pont-coque).
   *   - « recu » : ce que le moteur a écrit, dans l'ordre, sans trou ni redite. Les paquets ne suivent pas les trames :
   *     une trame peut être coupée entre deux paquets, c'est pont-coque qui les recolle.
   *   - Un seul paquet à la fois : la coque attend que « recu » ait rendu la main avant d'en donner un autre, et
   *     pendant ce temps elle ne lit pas ce que le moteur écrit. C'est ce qui empêche le retard de grandir : le moteur
   *     n'attend jamais (lien/serveur.h), et jette de lui-même ce qui n'a de sens que tout de suite (la position, les
   *     niveaux) quand on ne le lit pas assez vite. Une coque qui lirait d'avance garderait ces messages périmés.
   *   - Elle ne retient rien non plus : dès que « recu » a rendu, tout ce qui est lisible part d'un coup.
   *   - « ferme » : le tuyau s'est fermé sans qu'on le demande (le moteur est tombé, ou la coque l'a arrêté). Une
   *     fois ; ensuite plus rien n'arrive, jusqu'au prochain « ouvrir ».
   */
  suivre(suite: SuiteDuTuyau): () => void;
}

export interface SuiteDuTuyau {
  recu(octets: Uint8Array): void;
  /** « detail » : pour le journal. */
  ferme(detail: string): void;
}

// ---- Le dossier -------------------------------------------------------------------------------------------------

/**
 * Le dossier de l'app : sur l'iPhone, Documents, que Fichiers montre. Tout ce que la page lit ou écrit y est.
 *
 * Un nom est un chemin relatif à ce dossier, ses parts séparées par « / » : « Song.atelier », « exports/Song.wav ».
 * La coque répond « refuse » à un nom vide, qui commence par « / », ou dont une part est vide, « . » ou « .. », ou
 * porte un caractère de contrôle : rien ne sort du dossier. Un lien ne se suit pas.
 */
export interface Dossier {
  /**
   * Ce qu'il y a dans ce dossier (« » : le dossier de l'app lui-même), sans descendre, sans les fichiers cachés (un
   * point en tête). L'ordre est libre. Un dossier qui n'existe pas : une liste vide, pas un échec.
   */
  lister(ou: string): Promise<Resultat<{ entrees: Entree[] }>>;
  /** Les octets d'un fichier. « absent » : il n'y est pas ; « trop_grand » : plus de DOSSIER_OCTETS_MAX. */
  lire(nom: string): Promise<Resultat<{ octets: Uint8Array }>>;
  /**
   * Écrit un fichier d'un coup : à côté, puis à la place de l'ancien. Coupée en route, l'écriture laisse l'ancien
   * intact, jamais une moitié. Les dossiers du nom sont faits s'ils manquent.
   */
  ecrire(nom: string, octets: Uint8Array): Promise<Resultat<object>>;
  /** Retire un fichier, ou un dossier vide. Ce qui n'y était pas : c'est fait aussi. */
  retirer(nom: string): Promise<Resultat<object>>;
  /**
   * Donne un autre nom à un fichier ou à un dossier, d'un coup (S411). Les dossiers du nouveau nom sont faits s'ils
   * manquent. « absent » : il n'y est pas ; « refuse » : le nouveau nom est déjà pris, et rien n'est remplacé.
   */
  deplacer(de: string, vers: string): Promise<Resultat<object>>;
  /** Fait ce dossier, et ceux de son chemin (S411). Déjà là : c'est fait aussi. */
  faire(nom: string): Promise<Resultat<object>>;
  /**
   * Le chemin entier de ce nom sur la machine, qu'il y ait là un fichier ou non (S411). Pour le moteur seulement, qui
   * écrit lui-même le WAV d'un export et refuse un chemin relatif : pont-coque le lui donne et ne le garde pas, et
   * l'interface ne le voit jamais (la fin de l'export lui revient sous son nom du dossier). C'est la seule entorse à
   * « la page n'apprend aucun chemin ».
   */
  chemin(nom: string): Promise<Resultat<{ chemin: string }>>;
}

export interface Entree {
  /** Son nom dans le dossier listé, sans chemin. */
  nom: string;
  dossier: boolean;
  /** En octets ; 0 pour un dossier. */
  taille: number;
  /** Sa dernière modification, en millisecondes depuis 1970. */
  modifie: number;
}

// ---- Le dossier commun ------------------------------------------------------------------------------------------

/**
 * Un second dossier, hors de l'app, que d'autres appareils voient aussi (S651) : « TakoTakt » d'iCloud Drive, où le Mac range
 * ses morceaux. L'utilisateur le choisit une fois dans le sélecteur du système ; la coque s'en souvient d'un lancement à
 * l'autre. Tant qu'il n'y en a pas, rien ne change : le dossier de l'app est toujours là, et ses morceaux y restent.
 *
 * Un nom y est à plat : ni « / », ni point en tête. D'autres y écrivent : une coque ne remplace jamais un fichier sans
 * vérifier d'abord que c'est bien celui que la page connaît (sa « marque », le sha256 de ses octets, en hexadécimal), et
 * les deux se font d'un seul tenant (sur l'iPhone, sous NSFileCoordinator). Aucune demande n'en retient une autre du dossier
 * de l'app : un fichier peut mettre longtemps à descendre. Et aucune n'attend sans fin : « attend » veut dire qu'iCloud n'a pas
 * répondu à temps, et que rien ne s'est écrit. La règle entière : contrats/DOSSIER.md.
 */
export interface DossierCommun {
  /** Le nom du dossier choisi (null : aucun), et celui de cet appareil. « perdu » : choisi, mais il n'est plus là (déplacé,
   * effacé, l'app réinstallée). */
  ou(): Promise<Resultat<{ nom: string | null; appareil: string; perdu: boolean }>>;
  /** Le sélecteur du système, pour un dossier. « annule » : refermé sans rien choisir, celui d'avant reste. */
  choisir(): Promise<Resultat<{ nom: string }>>;
  /** Ne plus s'en servir. Rien n'y est retiré. */
  oublier(): Promise<Resultat<object>>;
  /** Ses fichiers, sans les cachés ni les dossiers. */
  lister(): Promise<Resultat<{ entrees: EntreeCommune[] }>>;
  /** Les octets d'un fichier et leur marque. Celui qui n'est pas encore sur l'appareil descend d'abord. */
  lire(nom: string): Promise<Resultat<{ octets: Uint8Array; marque: string }>>;
  /**
   * Met ces octets à la place du fichier qui a cette marque ; null : la place doit être libre. Rien n'a bougé si ce n'est pas
   * « fait » : « change », un autre l'a écrit ; « absent », il n'y est plus ; « pris », la place ne l'est pas.
   */
  poser(nom: string, octets: Uint8Array, marque: string | null): Promise<Resultat<{ pose: Pose; marque: string }>>;
  /** Comme Dossier.deplacer. */
  deplacer(de: string, vers: string): Promise<Resultat<object>>;
  /** À la corbeille d'iCloud Drive, d'où il se reprend. */
  jeter(nom: string): Promise<Resultat<object>>;
  /** Ce que le système a mis de côté parce que deux appareils avaient changé le même fichier sans se voir. */
  conflits(): Promise<Resultat<{ versions: VersionDeCote[] }>>;
  /** Cette version-là a sa place : le système peut l'oublier. */
  resoudre(nom: string, marque: string): Promise<Resultat<object>>;
  /** Appelle « suite » quand quelque chose y a bougé ; rend de quoi ne plus suivre. */
  suivre(suite: () => void): () => void;
}
export type Pose = 'fait' | 'change' | 'absent' | 'pris';
export interface EntreeCommune {
  nom: string;
  taille: number;
  /** En millisecondes depuis 1970. */
  modifie: number;
  /** Il est sur l'appareil ; faux : encore dans iCloud, il descendra quand on le lira. */
  la: boolean;
}
export interface VersionDeCote {
  /** Le fichier dont c'est une autre version. */
  nom: string;
  /** Celui qui l'a écrite. */
  appareil: string;
  octets: Uint8Array;
  marque: string;
}

/** Ce que pèse au plus un fichier lu ou écrit par la page : un projet et ses samples, un fichier de son. */
export const DOSSIER_OCTETS_MAX = 64 * 1024 * 1024;

// ---- Le système -------------------------------------------------------------------------------------------------

/**
 * Ce qui passe par une feuille du système. Une seule à la fois : une demande faite pendant qu'une feuille est ouverte
 * répond « refuse ». Refermée sans rien choisir : « annule ».
 *
 * Une coque qui n'a pas une feuille répond « refuse » : la page le dit, et rien ne plante.
 */
export interface Systeme {
  /**
   * Le sélecteur de fichiers du système (sur l'iPhone, celui de Fichiers : iCloud Drive y est). La coque rend le nom
   * de chaque fichier choisi, sans dossier, et ses octets : une copie, la page ne sait pas d'où.
   * « extensions » : sans point, en minuscules (« atelier », « sds », « wav ») ; vide : n'importe quel fichier.
   * « trop_grand » : un des fichiers dépasse DOSSIER_OCTETS_MAX.
   */
  demanderFichier(demande: DemandeDeFichier): Promise<Resultat<{ fichiers: FichierDonne[] }>>;
  /**
   * Propose à l'utilisateur de poser ailleurs une copie de ce fichier du dossier (« Enregistrer dans Fichiers »).
   * Le fichier du dossier reste.
   */
  proposerFichier(nom: string): Promise<Resultat<object>>;
  /**
   * La feuille de partage du système, pour ce fichier du dossier ; pour un dossier, les fichiers qu'il contient. Rend
   * quand elle se referme : réussi, qu'on ait partagé ou non. « commun » : c'est un fichier du dossier commun.
   */
  partager(nom: string, commun?: boolean): Promise<Resultat<object>>;
  /**
   * « Ouvrir avec » (S411) : un fichier qu'une autre app donne à celle-ci (Fichiers, AirDrop, un message), ou qu'on
   * touche dans son dossier. La coque le garde, un seul à la fois (le dernier venu), et appelle « suite » : au moment
   * où l'on se met à suivre s'il attendait déjà (celui qui a lancé l'app), puis à chaque fichier. Rend de quoi ne
   * plus suivre.
   */
  suivreRecus(suite: () => void): () => void;
  /**
   * Le fichier qui attend : son nom et ses octets, une copie. Une fois : pris, la coque l'oublie (et retire la copie
   * que le système avait posée pour elle). « absent » : aucun n'attend ; « trop_grand » : plus de DOSSIER_OCTETS_MAX.
   */
  prendreRecu(): Promise<Resultat<{ fichier: FichierDonne }>>;
  /** Une vibration courte sous le doigt. Rien si l'appareil n'en fait pas ; jamais un son. */
  vibrer(): void;
  /**
   * TakoTakt Lab, l'éditeur de sons de la DS, en plein écran par-dessus la page (S711). Il range ses sons dans
   * « takotakt/sons » du dossier de l'app. La page a arrêté sa lecture avant ; le moteur s'endort, et le Lab a le son et le
   * micro pour lui. Rend quand on en revient. « refuse » : cette coque ne le porte pas.
   */
  ouvrirLeLab(): Promise<Resultat<object>>;
  /**
   * La permission d'écouter le micro. « demander » : le système pose sa question si elle ne l'a jamais été. N'ouvre rien :
   * c'est le moteur qui demande le micro à la coque (atelier_options.micro). Absent : cette coque n'écoute rien.
   */
  micro?(demander: boolean): Promise<PermissionMicro>;
}

export interface DemandeDeFichier {
  extensions: readonly string[];
  /** Plusieurs fichiers d'un coup. */
  plusieurs: boolean;
}

export interface FichierDonne {
  nom: string;
  octets: Uint8Array;
}

// ---- La vie de l'app --------------------------------------------------------------------------------------------

/**
 * Les moments sont dans pont/api.ts (MomentDeVie). Ce qu'une coque en doit à la page, et ce qu'elle fait sans elle :
 *
 *   « derriere »  la page a quelques secondes, le temps d'un dossier.ecrire : elle lâche ce qui est tenu et enregistre
 *                 le morceau, et cesse de surveiller le moteur. Ensuite, compter qu'elle est FIGÉE : le système endort le
 *                 programme d'une page qu'on ne voit pas, même quand l'app joue encore. Rien de ce qui doit marcher
 *                 derrière ne passe donc par elle. La coque le dit au moteur (atelier_veille, ATELIER_DERRIERE) : ce qui
 *                 joue joue encore, et il s'endort de lui-même quand plus rien ne s'entend.
 *   « devant »    après avoir réveillé le moteur.
 *   « memoire »   quand le système le dit.
 *   « casque »    quand il se branche ; et dès que la page se met à suivre, s'il est déjà là.
 *
 * Ce qui n'est pas un moment, parce que la page n'y peut rien : un appel (le moteur arrête la lecture de lui-même, et rien
 * ne la relance qu'un geste) ; lire et arrêter depuis l'écran verrouillé (atelier_lecture). La page l'apprend par la
 * position du moteur, comme tout le reste.
 */
export interface Vie {
  /**
   * Appelle « suite » à chaque moment, à partir de maintenant ; rend de quoi ne plus suivre. La coque ne redit pas
   * où elle en est, le casque excepté : une page qui se charge est devant.
   */
  suivre(suite: (moment: MomentDeVie) => void): () => void;
  /** Le nom du morceau ouvert, à chaque fois qu'il change : ce que montre l'écran verrouillé. */
  titre(nom: string): void;
  /** L'interface est dessinée (ses polices sont là) : la coque peut ôter ce qui la cachait. Une fois par page. */
  prete(): void;
}

// ---- Le moteur, hors du tuyau -------------------------------------------------------------------------------------

/** Ce que le moteur sait faire sans qu'on lui parle par le tuyau : rien n'y change ce qui joue. */
export interface OutilsDuMoteur {
  /**
   * Relit un projet de la DS (les octets d'un `.sds`) : rend le JSON de mac/contrats/IMPORT.md, tel quel, comme
   * « atelier-moteur --importer » sur le Mac (atelier_importer dans une app). « fichier » : son nom, sans dossier.
   * Un son du Lab (`.son`) s'y relit aussi : le JSON est alors celui d'« Un son du Lab seul ».
   * « illisible » : ce n'est ni un projet de la DS que ce moteur sait lire, ni un son du Lab.
   */
  importer(sds: Uint8Array, fichier: string): Promise<Resultat<{ json: string }>>;
}

// ---- Le fil : une coque écrite hors de la page -------------------------------------------------------------------
//
// Une coque native ne voit que du texte. « coqueParFil » (fil.ts) fait une Coque de deux choses :
//
//   1. De la page vers la coque : la page poste UN TEXTE, le JSON d'une Demande.
//        - Dans une vue web d'Apple : window.webkit.messageHandlers.coque.postMessage(texte). Côté Swift, un seul
//          gestionnaire de messages, nommé « coque » (WKScriptMessageHandler suffit : la réponse ne passe pas par lui).
//        - Ailleurs : une fonction window.coquePoste(texte), posée par la coque avant que la page ne se charge.
//   2. De la coque vers la page : la coque appelle window.coque.dire(nouvelle), où « nouvelle » est une Nouvelle, en
//      objet ou en texte JSON (evaluateJavaScript("coque.dire(" + json + ")") : du JSON est du JavaScript). La page pose
//      window.coque avant sa première demande ; la coque n'appelle rien avant d'avoir reçu une demande.
//
// Les règles du fil :
//   - Une demande qui porte « n » a UNE réponse, qui porte le même « n » : { n, ok: true, … } ou { n, ok: false,
//     raison, detail }. Une demande sans « n » n'en a pas. Une demande que la coque ne connaît pas (« quoi » inconnu) et
//     qui porte « n » : { n, ok: false, raison: 'refuse', detail }.
//   - Les appels à « dire » se font un par un, dans l'ordre où les choses sont arrivées (sur l'iPhone : tous du fil
//     principal). La réponse à tuyau.ouvrir passe donc après le dernier octet du moteur d'avant.
//   - Les octets voyagent en base64 (RFC 4648, l'alphabet ordinaire, avec ses « = », sans retour à la ligne).
//   - tuyau.recu : un seul en vol. La coque attend que son « dire » ait rendu (le retour d'evaluateJavaScript) avant
//     d'en donner un autre, sans lire la prise du moteur entre-temps ; puis elle donne d'un coup tout ce qui est
//     lisible, 256 Ko au plus par paquet. Voir Tuyau.suivre : c'est la règle qui empêche le retard de grandir.
//   - tuyau.ecrire : les octets s'écrivent en entier et dans l'ordre des demandes, sans que le fil qui reçoit les
//     messages attende le moteur (une file, vidée quand la prise veut bien).
//   - Ce que « dire » lève n'est pas une réponse : la page ne lève rien exprès, et la coque n'a rien à en faire.

/** Ce que la page demande à une coque native : le texte posté est le JSON de l'une d'elles. */
export type Demande =
  /** Réponse : { secret: string }. En cas d'échec, seul « detail » compte. */
  | { n: number; quoi: 'tuyau.ouvrir' }
  | { quoi: 'tuyau.ecrire'; octets: string }
  /** Réponse : { entrees: Entree[] }. */
  | { n: number; quoi: 'dossier.lister'; ou: string }
  /** Réponse : { octets: string }. */
  | { n: number; quoi: 'dossier.lire'; nom: string }
  | { n: number; quoi: 'dossier.ecrire'; nom: string; octets: string }
  | { n: number; quoi: 'dossier.retirer'; nom: string }
  | { n: number; quoi: 'dossier.deplacer'; de: string; vers: string }
  | { n: number; quoi: 'dossier.faire'; nom: string }
  /** Réponse : { chemin: string }. */
  | { n: number; quoi: 'dossier.chemin'; nom: string }
  /** Réponse : { nom: string | null; appareil: string }. */
  | { n: number; quoi: 'commun.ou' }
  /** Réponse : { nom: string }. */
  | { n: number; quoi: 'commun.choisir' }
  | { n: number; quoi: 'commun.oublier' }
  /** Réponse : { entrees: EntreeCommune[] }. */
  | { n: number; quoi: 'commun.lister' }
  /** Réponse : { octets: string; marque: string }. */
  | { n: number; quoi: 'commun.lire'; nom: string }
  /** Réponse : { pose: Pose; marque: string }. « marque » de la demande : null, la place doit être libre. */
  | { n: number; quoi: 'commun.poser'; nom: string; octets: string; marque: string | null }
  | { n: number; quoi: 'commun.deplacer'; de: string; vers: string }
  | { n: number; quoi: 'commun.jeter'; nom: string }
  /** Réponse : { versions: { nom: string; appareil: string; octets: string; marque: string }[] }. */
  | { n: number; quoi: 'commun.conflits' }
  | { n: number; quoi: 'commun.resoudre'; nom: string; marque: string }
  /** À partir de là, la coque dit quand quelque chose y bouge (la Nouvelle « commun.change »). Demandé une fois par page. */
  | { quoi: 'commun.suivre' }
  /** Réponse : { fichiers: { nom: string; octets: string }[] }. */
  | { n: number; quoi: 'systeme.demander'; extensions: string[]; plusieurs: boolean }
  | { n: number; quoi: 'systeme.proposer'; nom: string }
  | { n: number; quoi: 'systeme.partager'; nom: string; commun?: boolean }
  | { quoi: 'systeme.vibrer' }
  /** Réponse : rien de plus, quand le Lab se referme. */
  | { n: number; quoi: 'systeme.lab' }
  /** Réponse : « permission », une PermissionMicro ; quand l'utilisateur a répondu, si on le lui demande. */
  | { n: number; quoi: 'systeme.micro'; demander: boolean }
  /** À partir de là, la coque dit chaque fichier qui attend (la Nouvelle « systeme.recu »), et tout de suite s'il y en
   * a déjà un. Demandé une fois par page. */
  | { quoi: 'systeme.suivre' }
  /** Réponse : { fichier: { nom: string; octets: string } }. */
  | { n: number; quoi: 'systeme.prendre' }
  /** Réponse : { json: string }. */
  | { n: number; quoi: 'moteur.importer'; octets: string; fichier: string }
  /** À partir de là, la coque dit chaque moment (la Nouvelle « vie »). Demandé une fois par page. */
  | { quoi: 'vie.suivre' }
  | { quoi: 'vie.titre'; nom: string }
  | { quoi: 'vie.prete' };

/** Ce qu'une coque native dit à la page, par window.coque.dire. */
export type Nouvelle =
  /** La réponse à la demande « n » ; ses autres champs : ceux que dit la Demande. */
  | ({ n: number; ok: true } & Record<string, unknown>)
  /** « raison » : une RaisonFichier de pont/api.ts (« absent », « refuse », « annule », « trop_grand »…). */
  | { n: number; ok: false; raison: string; detail: string }
  | { quoi: 'tuyau.recu'; octets: string }
  | { quoi: 'tuyau.ferme'; detail: string }
  /** Un fichier attend : systeme.prendre le donne. */
  | { quoi: 'systeme.recu' }
  /** Quelque chose a bougé dans le dossier commun. */
  | { quoi: 'commun.change' }
  | { quoi: 'vie'; moment: MomentDeVie };

/** Ce qu'une coque native trouve dans la page, et ce que la page y cherche. */
declare global {
  interface Window {
    /** Posé par la page (fil.ts). */
    coque?: { dire(nouvelle: Nouvelle | string): void };
    /** Posé par une coque qui n'est pas une vue web d'Apple. */
    coquePoste?: (texte: string) => void;
    webkit?: { messageHandlers?: { coque?: { postMessage(texte: string): unknown } } };
  }
}
