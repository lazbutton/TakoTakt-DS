// TakoTakt Atelier : un faux pont, pour essayer l'interface sans Electron ni moteur (essais
// unitaires, galerie, captures d'un écran). Il répond comme l'app, garde ce qu'on lui envoie, et
// rejoue une télémétrie écrite d'avance (telemetrie-essai.json), une image par pas : c'est l'essai
// qui fait avancer les pas, pas l'horloge.
//
// Son frère, essais/app/faux-moteur.ts, est un vrai processus qui parle le protocole sur la prise.
import type { ReponseVersDs } from '../../modele/versDs';
import type {
  EtatDocument,
  EtatMoteur,
  EtatVersDs,
  FinVersDs,
  MessageDeLInterface,
  MessageDuMoteur,
  Pont,
  RaisonMoteur,
  Reponse,
} from '../../pont/api';
import { fausseOnde } from './fausse-onde';
import { FausseEntree } from './fausse-entree';
import telemetrie from './telemetrie-essai.json';

/** La télémétrie à l'arrêt, et celle de chaque pas de la lecture. */
export const ARRET = telemetrie.arret as MessageDuMoteur[];
export const LECTURE = telemetrie.lecture as MessageDuMoteur[][];

export class FauxPont implements Pont {
  /** Tout ce que l'interface a envoyé, lot par lot. */
  readonly lots: { lancement: number; lot: readonly MessageDeLInterface[] }[] = [];
  /** Les relances demandées par l'interface. */
  relances = 0;
  private courant: EtatMoteur = { etat: 'attente' };
  private lancements = 0;
  private pas = -1;
  private readonly suites: ((e: EtatMoteur) => void)[] = [];
  private readonly ecoutes: ((lot: MessageDuMoteur[]) => void)[] = [];

  /** L'entrée son : elle répond seule, et l'essai y fait passer le temps (fausse-entree.ts). */
  readonly entree = new FausseEntree((lot) => this.dire(lot));
  /** La vie d'un téléphone : aucune, sauf celle qu'un essai y met. */
  vie?: NonNullable<Pont['vie']>;
  /** Le système laisse écouter le micro. */
  micro: NonNullable<Pont['micro']> = {
    permission: () => Promise.resolve('accordee'),
    demander: () => Promise.resolve('accordee'),
  };

  // Ce que l'essai commande

  /** Un moteur neuf répond. */
  demarrer(apres: RaisonMoteur | null = null): void {
    this.pas = -1;
    this.changer({ etat: 'pret', version: '0.0.0', reglages: 495, lancement: ++this.lancements, apres });
    this.dire(ARRET);
  }
  changer(etat: EtatMoteur): void {
    this.courant = etat;
    for (const s of this.suites) s(etat);
  }
  dire(lot: MessageDuMoteur[]): void {
    for (const s of this.ecoutes) s(lot);
  }
  /** Un pas de plus, si l'interface a lancé la lecture ; en boucle sur deux mesures. */
  avancer(): void {
    if (this.pas < 0) return;
    const image = LECTURE[this.pas++ % LECTURE.length];
    if (image !== undefined) this.dire(image);
  }
  /** Tous les messages envoyés, à la suite. */
  get envoyes(): MessageDeLInterface[] {
    return this.lots.flatMap((l) => l.lot);
  }

  // Le pont

  readonly moteur: Pont['moteur'] = {
    etat: () => Promise.resolve(this.courant),
    suivre: (suite) => suivre(this.suites, suite),
    envoyer: (lancement, lot) => {
      this.lots.push({ lancement, lot });
      const ondes = lot.flatMap((m) => (m.type === 'fut_onde_lire' ? [fausseOnde(m)] : []));
      // Comme le vrai : après le tour en cours, jamais pendant l'envoi.
      if (ondes.length > 0) queueMicrotask(() => this.dire(ondes));
      const entree = lot.flatMap((m) => this.entree.recu(m));
      if (entree.length > 0) queueMicrotask(() => this.dire(entree));
      for (const m of lot) {
        if (m.type !== 'transport') continue;
        this.pas = m.lecture === 1 ? 0 : -1;
        if (m.lecture === 0) this.dire(ARRET);
      }
      return Promise.resolve([]);
    },
    recevoir: (suite) => suivre(this.ecoutes, suite),
    relancer: () => {
      this.relances++;
    },
  };
  // Les fichiers et la carte : rien par défaut. Un essai y met les réponses qu'il veut.
  fichiers: Pont['fichiers'] = {
    ouvrir: () => Promise.resolve(ANNULE),
    rouvrir: () => Promise.resolve(ANNULE),
    regarder: () => Promise.resolve(ANNULE),
    ouvrirSons: () => Promise.resolve(ANNULE),
    enregistrer: () => Promise.resolve(ANNULE),
    enregistrerSous: () => Promise.resolve(ANNULE),
    enregistrerTous: () => Promise.resolve(ANNULE),
    recents: () => Promise.resolve([]),
    oublierRecents: () => Promise.resolve(),
    exporter: () => Promise.resolve(ANNULE),
    // Le dossier de Musique d'un utilisateur qui n'existe pas : de quoi montrer un chemin, rien ne s'écrit.
    destination: (d) =>
      Promise.resolve({ ok: true, chemin: `/Users/moi/Music/TakoTakt/${d.nom}${d.quoi === 1 ? '' : '.wav'}` }),
    prendreRecu: () => Promise.resolve(null),
    lireRecu: () => Promise.resolve(ANNULE),
    suivreRecus: () => () => undefined,
  };
  /** Les sons à soi : aucun, sauf ceux qu'un essai y met. */
  sons?: NonNullable<Pont['sons']>;
  /** Le dossier des morceaux (S650) : aucun, sauf celui qu'un essai y met. */
  dossier?: NonNullable<Pont['dossier']>;
  ds: Pont['ds'] = {
    cartes: () => Promise.resolve([]),
    suivreCartes: () => () => undefined,
    choisirDossier: () => Promise.resolve(ANNULE),
    importer: () => Promise.resolve(ANNULE),
    apercu: () => Promise.resolve(ANNULE),
    ecouterLeWifi: () => Promise.resolve({ ecoute: 'non', adresses: [], arrive: null, fini: null }),
    suivreLeWifi: () => () => undefined,
    recus: () => Promise.resolve({ nom: '', chemin: '', fichiers: [] }),
  };
  /** Envoyer à la DS (S652) : une carte branchée, une console qui attend, et tout réussit ; un essai y change ce qu'il veut. */
  readonly versDs = new FauxVersDs();
  aquarium: Pont['aquarium'] = {
    ecouter: () => Promise.resolve({ ecoute: 'non', adresses: [], ecrans: 0, neuf: 0 }),
    dire: () => undefined,
    suivre: () => () => undefined,
    entendre: () => () => undefined,
  };
  /** Ce que l'interface a dit du projet ouvert, et ce que répondra l'utilisateur. */
  readonly documents: EtatDocument[] = [];
  reponse: Reponse = 'annuler';
  private readonly fermetures: (() => Promise<boolean>)[] = [];
  readonly document: Pont['document'] = {
    dire: (etat) => void this.documents.push(etat),
    quoiFaire: () => Promise.resolve(this.reponse),
    suivreFermeture: (enregistrer) => suivre(this.fermetures, enregistrer),
  };
  /** L'app se ferme, et l'utilisateur veut enregistrer. */
  fermer(): Promise<boolean> {
    return this.fermetures[0]?.() ?? Promise.resolve(false);
  }
  prete(): void {
    // Personne n'attend.
  }
}

/** Le faux envoi vers la DS. Ce que l'essai commande : `changer` (les destinations, l'envoi), `reponse` et `fin` d'avance, ou
 * `retenir` pour finir un envoi quand il veut. */
export class FauxVersDs implements NonNullable<Pont['versDs']> {
  etat: EtatVersDs = {
    ecoute: 'non',
    destinations: [
      { id: 'carte-1', sorte: 'carte', nom: 'NDS' },
      { id: 'console-1', sorte: 'console', nom: 'Tako' },
    ],
    envoi: null,
  };
  /** Les demandes préparées, et les envois : ce morceau, vers là. */
  readonly demandes: string[] = [];
  readonly envois: (readonly [pret: string, vers: string])[] = [];
  reponse: ReponseVersDs = { fichier: 'moon', pistes: [null, null, null, null], sons: [], poids: 0, baisse: 0 };
  /** Un refus de preparer ; null : il réussit. */
  refus: 'lourd' | 'moteur' | null = null;
  fin: FinVersDs = { ok: true, fichier: 'moon' };
  /** Vrai : un envoi attend finir(). */
  retenir = false;
  private readonly suites: ((e: EtatVersDs) => void)[] = [];
  private attend: ((fin: FinVersDs) => void) | null = null;

  changer(e: Partial<EtatVersDs>): void {
    this.etat = { ...this.etat, ...e };
    for (const s of this.suites) s(this.etat);
  }
  finir(fin: FinVersDs = this.fin): void {
    this.changer({ envoi: null });
    this.attend?.(fin);
    this.attend = null;
  }

  chercher(oui: boolean): Promise<EtatVersDs> {
    this.changer({ ecoute: oui ? 'oui' : 'non' });
    return Promise.resolve(this.etat);
  }
  suivre(suite: (etat: EtatVersDs) => void): () => void {
    return suivre(this.suites, suite);
  }
  preparer(demande: string): ReturnType<NonNullable<Pont['versDs']>['preparer']> {
    this.demandes.push(demande);
    const { refus } = this;
    if (refus !== null) return Promise.resolve({ ok: false, raison: refus, detail: '' });
    return Promise.resolve({ ok: true, pret: `pret-${this.demandes.length}`, reponse: this.reponse, octets: 3632 });
  }
  envoyer(pret: string, vers: string): Promise<FinVersDs> {
    this.envois.push([pret, vers]);
    const la = this.etat.destinations.find((d) => d.id === vers);
    if (la === undefined) return Promise.resolve({ ok: false, raison: 'partie', detail: '' });
    this.changer({ envoi: { vers: la, part: 0 } });
    return new Promise((ok) => {
      this.attend = ok;
      if (!this.retenir) this.finir();
    });
  }
  arreter(): void {
    this.finir({ ok: false, raison: 'arret', detail: '' });
  }
}

const ANNULE = { ok: false, raison: 'annule', detail: '' } as const;

function suivre<T>(liste: T[], suite: T): () => void {
  liste.push(suite);
  return () => {
    const i = liste.indexOf(suite);
    if (i >= 0) liste.splice(i, 1);
  };
}
