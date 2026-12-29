// TakoTakt Atelier : un faux pont, pour essayer l'interface sans Electron ni moteur (essais
// unitaires, galerie, captures d'un écran). Il répond comme l'app, garde ce qu'on lui envoie, et
// rejoue une télémétrie écrite d'avance (telemetrie-essai.json), une image par pas : c'est l'essai
// qui fait avancer les pas, pas l'horloge.
//
// Son frère, essais/app/faux-moteur.ts, est un vrai processus qui parle le protocole sur la prise.
import type {
  EtatDocument,
  EtatMoteur,
  MessageDeLInterface,
  MessageDuMoteur,
  Pont,
  RaisonMoteur,
  Reponse,
} from '../../pont/api';
import { fausseOnde } from './fausse-onde';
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

const ANNULE = { ok: false, raison: 'annule', detail: '' } as const;

function suivre<T>(liste: T[], suite: T): () => void {
  liste.push(suite);
  return () => {
    const i = liste.indexOf(suite);
    if (i >= 0) liste.splice(i, 1);
  };
}
