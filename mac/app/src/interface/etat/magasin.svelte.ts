// TakoTakt Atelier : le magasin de l'interface, et sa liaison au moteur. Les écrans y lisent l'état
// du moteur et sa télémétrie (des $state : ce qui les lit se redessine seul), et y envoient leurs
// messages. Le projet, lui, est à modele/ : le magasin ne fait que demander de quoi le redonner en
// entier à un moteur neuf (« projetEntier »).
import type {
  Courbe,
  MsgBaisses,
  MsgBaissesSuite,
  MsgCases,
  MsgCharge,
  MsgEnveloppes,
  MsgErreur,
  MsgExportFini,
  MsgExportMesure,
  MsgFilsDuSon,
  MsgJouent,
  MsgJouentSuite,
  MsgModulations,
  MsgNiveaux,
  MsgNiveauxEtages,
  MsgNiveauxSuite,
  MsgPosition,
  MsgSondes,
  MsgSorties,
  MsgSpectreEffets,
  MsgSpectres,
  MsgSpectresSuite,
  MsgTours,
  MsgVariations,
  MsgVoix,
  MsgVoixSuite,
} from '../../gen/protocole';
import type { EtatMoteur, MessageDeLInterface, MessageDuMoteur, Pont } from '../../pont/api';
import { HORLOGE, Regroupeur, type Horloge } from '../../pont/regroupeur';
import { cleDEnvoi, presseDEnvoi } from './envois';
import { FilsDuSon, type Rangement } from './fils';

export class Magasin {
  /** Où en est le moteur. */
  moteur = $state.raw<EtatMoteur>({ etat: 'attente' });

  // La télémétrie : le dernier message de chaque sorte, null tant qu'il n'y en a pas, et de nouveau
  // null dès que le moteur tombe : une position ou un niveau figés mentiraient.
  position = $state.raw<MsgPosition | null>(null);
  niveaux = $state.raw<MsgNiveaux | null>(null);
  voix = $state.raw<MsgVoix | null>(null);
  charge = $state.raw<MsgCharge | null>(null);
  sondes = $state.raw<MsgSondes | null>(null);
  spectres = $state.raw<MsgSpectres | null>(null);
  /** Avant et après les effets d'une tranche, quand on la regarde (regards : « effets »). */
  spectreEffets = $state.raw<MsgSpectreEffets | null>(null);
  // Ce que le moteur mesure en plus, quand on le demande (regards : « mesures », « charge »).
  niveauxEtages = $state.raw<MsgNiveauxEtages | null>(null);
  enveloppes = $state.raw<MsgEnveloppes | null>(null);
  chargeBras = $state.raw<readonly number[] | null>(null);
  /** Ce que les coupures et la scène laissent jouer, quand on l'entend. */
  jouent = $state.raw<MsgJouent | null>(null);
  /** La variation que joue chaque piste et celle qui l'attend (S510), les tranches 0 à 4 puis 8 à 10. null : rien n'en a
   * été dit, donc chacune joue la première et rien n'attend. */
  variations = $state.raw<MsgVariations | null>(null);
  /** D'où se comptent les tours des pas à condition, les fills qui jouent et le décompte. null : rien n'en a été dit. */
  tours = $state.raw<MsgTours | null>(null);
  /** La case qui attend chaque piste (piste_case) ; null : aucune. À lire par atelier.caseEnAttente. */
  cases = $state.raw<MsgCases | null>(null);
  // Ce que « niveaux », « voix », « jouent » et « spectres » ne disent pas : les pistes d'après le général (tranches 8 à
  // 10), à partir de « premiere ».
  niveauxSuite = $state.raw<MsgNiveauxSuite | null>(null);
  voixSuite = $state.raw<MsgVoixSuite | null>(null);
  jouentSuite = $state.raw<MsgJouentSuite | null>(null);
  spectresSuite = $state.raw<MsgSpectresSuite | null>(null);
  /** De combien les effets de dynamique baissent le son, toutes les tranches : la suite est remise à sa place. */
  baisses = $state.raw<MsgBaisses | null>(null);
  /** Les LFO et le suiveur de la piste qu'on regarde (regards.svelte.ts). */
  modulations = $state.raw<MsgModulations | null>(null);
  sorties = $state.raw<MsgSorties | null>(null);
  /** Les fils de calcul que la carte ouverte ne sait pas à son service : le son peut décrocher. null : tout va bien. */
  fils = $state.raw<Pick<MsgFilsDuSon, 'fils' | 'hors_groupe'> | null>(null);
  /** L'export en cours, de 0 à 1 ; null : aucun. */
  exportAvance = $state.raw<number | null>(null);
  exportFini = $state.raw<MsgExportFini | null>(null);
  /** Ce qu'on a mesuré sur chaque fichier du dernier export : un seul, ou un par piste. Vide dès qu'un autre part. */
  exportMesures = $state.raw<readonly MsgExportMesure[]>([]);
  /** La dernière erreur que le moteur a dite. */
  erreur = $state.raw<MsgErreur | null>(null);

  /**
   * Tout le projet en messages, de projet_debut à projet_fin : ce qu'il faut redonner à un moteur
   * neuf. Celui qui tient le projet la pose ; elle est appelée à chaque nouveau lancement.
   */
  projetEntier: (() => readonly MessageDeLInterface[]) | null = null;

  private readonly oreilles: ((m: MessageDuMoteur) => void)[] = [];
  private readonly guetteurs: (() => void)[] = [];
  private readonly temoins: ((m: MessageDeLInterface) => void)[] = [];
  private pont: Pont | null = null;
  /** Le moteur à qui l'on parle ; null : il n'y en a pas. */
  private lancement: number | null = null;
  private readonly envois: Regroupeur<MessageDeLInterface>;
  /** Ce que le moteur ne sait pas encore faire, dit une fois chacun au journal. */
  private readonly ignores: string[] = [];

  private readonly filsDuSon: FilsDuSon;
  private baissesSuite: MsgBaissesSuite | null = null;

  /** « rangement » : ce qui survit au rechargement de la page (fils.ts) ; null : rien. */
  constructor(horloge: Horloge = HORLOGE, rangement: Rangement | null = null) {
    this.envois = new Regroupeur(cleDEnvoi, (lot) => this.partir(lot), horloge, presseDEnvoi);
    this.filsDuSon = new FilsDuSon((fils) => (this.fils = fils), horloge, rangement);
  }

  /** Relie le magasin au reste de l'app (window.atelier, ou un faux) ; rend de quoi le délier. */
  brancher(pont: Pont): () => void {
    this.pont = pont;
    let dit = false;
    const finEtat = pont.moteur.suivre((e) => {
      dit = true;
      this.changer(e);
    });
    const finRecu = pont.moteur.recevoir((lot) => this.recevoir(lot));
    // L'état d'avant notre arrivée ; un changement reçu entre-temps en sait plus.
    void pont.moteur.etat().then((e) => {
      if (!dit && this.pont === pont) this.changer(e);
    });
    return () => {
      finEtat();
      finRecu();
      this.pont = null;
      this.lancement = null;
      this.envois.vider();
    };
  }

  /**
   * Envoie des messages au moteur, regroupés : soixante lots par seconde au plus, la dernière valeur
   * d'un réglage remplaçant les précédentes ; une note jouée à la main part, elle, tout de suite (envois.ts). Rend faux si le moteur n'est pas là : ils sont alors
   * perdus, et c'est sans suite pour le projet, qui repartira en entier vers le prochain moteur.
   */
  envoyer(...messages: MessageDeLInterface[]): boolean {
    if (this.lancement === null) return false;
    for (const m of messages) {
      this.filsDuSon.dire(m);
      this.envois.ajouter(m);
      for (const t of [...this.temoins]) t(m);
    }
    return true;
  }

  /** Fait partir ce qui attend son lot : avant une demande qui passe par un autre canal et en dépend (l'export). */
  presser(): void {
    this.envois.presser();
  }

  /** Une vibration courte sous le doigt, là où l'appareil en fait. */
  vibrer(): void {
    this.pont?.vibrer?.();
  }

  /** Le moteur est là, et répond. */
  get pret(): boolean {
    return this.moteur.etat === 'pret';
  }

  /** Appelle « suite » à chaque message du moteur, pour ce qui est un fait et non un état (une erreur,
   * un export fini) ; rend de quoi arrêter. */
  entendre(suite: (m: MessageDuMoteur) => void): () => void {
    return inscrire(this.oreilles, suite);
  }

  /** Appelle « suite » à chaque message qui part au moteur, une fois en route : pour qui doit savoir où en est le moteur
   * sans qu'il le dise (un effet déplacé, plugins.svelte.ts) ; rend de quoi arrêter. */
  suivreEnvois(suite: (m: MessageDeLInterface) => void): () => void {
    return inscrire(this.temoins, suite);
  }

  /** Appelle « suite » quand le moteur tombe ou qu'un autre prend sa place : ce qu'on lui avait
   * demandé ne viendra plus. Avant que le projet entier ne lui soit redonné. */
  auChangement(suite: () => void): () => void {
    return inscrire(this.guetteurs, suite);
  }

  /** Relance un moteur auquel l'app a renoncé. */
  relancer(): void {
    this.pont?.moteur.relancer();
  }

  private partir(lot: MessageDeLInterface[]): void {
    if (this.pont === null || this.lancement === null) return;
    void this.pont.moteur.envoyer(this.lancement, lot).then(
      (refuses) => {
        for (const r of refuses) console.error(`message refusé : ${r}`);
      },
      (e: unknown) => console.error('envoi au moteur', e),
    );
  }

  private changer(etat: EtatMoteur): void {
    this.moteur = etat;
    const lancement = etat.etat === 'pret' || etat.etat === 'muet' ? etat.lancement : null;
    if (lancement === this.lancement) return;
    this.lancement = lancement;
    this.envois.vider();
    this.oublier();
    this.filsDuSon.changer(lancement);
    for (const g of [...this.guetteurs]) g();
    if (lancement !== null && this.projetEntier !== null) this.envoyer(...this.projetEntier());
  }

  private oublier(): void {
    this.position = null;
    this.niveaux = null;
    this.voix = null;
    this.charge = null;
    this.sondes = null;
    this.spectres = null;
    this.spectreEffets = null;
    this.niveauxEtages = null;
    this.enveloppes = null;
    this.chargeBras = null;
    this.jouent = null;
    this.variations = null;
    this.tours = null;
    this.cases = null;
    this.niveauxSuite = null;
    this.voixSuite = null;
    this.jouentSuite = null;
    this.spectresSuite = null;
    this.baisses = null;
    this.baissesSuite = null;
    this.modulations = null;
    this.sorties = null;
    this.exportAvance = null;
  }

  private recevoir(lot: readonly MessageDuMoteur[]): void {
    if (this.lancement === null) return;
    for (const m of lot) {
      this.prendre(m);
      this.filsDuSon.entendre(m);
      // De quelle carte il parle : une autre l'effacera.
      if (m.type === 'fils_du_son') this.envoyer({ type: 'sorties_lire' });
      for (const o of [...this.oreilles]) o(m);
    }
  }

  private prendre(m: MessageDuMoteur): void {
    switch (m.type) {
      case 'position':
        this.position = m;
        break;
      case 'niveaux':
        this.niveaux = m;
        break;
      case 'voix':
        this.voix = m;
        break;
      case 'charge':
        this.charge = m;
        break;
      case 'sondes':
        this.sondes = m;
        break;
      case 'spectres':
        this.spectres = m;
        break;
      case 'spectre_effets':
        this.spectreEffets = m;
        break;
      case 'niveaux_etages':
        this.niveauxEtages = m;
        break;
      case 'enveloppes':
        this.enveloppes = m;
        break;
      case 'charge_bras':
        this.chargeBras = m.parts;
        break;
      case 'jouent':
        this.jouent = m;
        break;
      case 'variations':
        this.variations = m;
        break;
      case 'tours':
        this.tours = m;
        break;
      case 'cases':
        this.cases = m;
        break;
      case 'niveaux_suite':
        this.niveauxSuite = m;
        break;
      case 'voix_suite':
        this.voixSuite = m;
        break;
      case 'jouent_suite':
        this.jouentSuite = m;
        break;
      case 'spectres_suite':
        this.spectresSuite = m;
        break;
      case 'baisses':
        this.baisses = { ...m, tranches: avecLaSuite(m.tranches, this.baissesSuite) };
        break;
      case 'baisses_suite': {
        // Le moteur ne redit « baisses » que quand elles changent : la suite se pose sur les dernières.
        this.baissesSuite = m;
        const avant = this.baisses ?? { type: 'baisses', tranches: [], limiteur: 0 };
        this.baisses = { ...avant, tranches: avecLaSuite(avant.tranches, m) };
        break;
      }
      case 'modulations':
        this.modulations = m;
        break;
      case 'sorties':
        this.sorties = m;
        break;
      case 'export_avance':
        // Le premier signe d'un autre export : les mesures étaient celles de celui d'avant.
        if (this.exportAvance === null) this.exportMesures = [];
        this.exportAvance = m.part;
        break;
      case 'export_mesure':
        this.exportMesures = [...this.exportMesures, m];
        break;
      case 'export_fini':
        this.exportAvance = null;
        this.exportFini = m;
        break;
      case 'erreur':
        this.erreur = m;
        console.warn(`moteur, erreur ${m.code} : ${m.texte}`);
        break;
      case 'ignore': {
        const quoi = `${m.quoi} ${m.id}`;
        if (this.ignores.includes(quoi)) break;
        this.ignores.push(quoi);
        console.info(`moteur : ignoré (quoi ${m.quoi}, id ${m.id})`);
        break;
      }
      default:
        // Un message d'un moteur plus neuf que l'app : laissé.
        break;
    }
  }
}

/** Les courbes des huit premières tranches, puis celles des pistes de plus à leur tranche. */
function avecLaSuite(tranches: readonly Courbe[], suite: MsgBaissesSuite | null): Courbe[] {
  if (suite === null) return [...tranches];
  const premieres = Array.from({ length: suite.premiere }, (_, t) => tranches[t] ?? { points: [] });
  return [...premieres, ...suite.tranches];
}

function inscrire<T>(liste: T[], suite: T): () => void {
  liste.push(suite);
  return () => {
    const i = liste.indexOf(suite);
    if (i >= 0) liste.splice(i, 1);
  };
}

/** Le magasin de l'app : entree.ts le branche sur window.atelier. */
export const magasin = new Magasin(HORLOGE, typeof sessionStorage === 'undefined' ? null : sessionStorage);
