// TakoTakt Atelier : l'app ouverte. Elle tient le projet (l'historique de modele/), son fichier, ce que
// l'écran montre, et tout ce qu'on peut faire : lire, régler, annuler, ouvrir, enregistrer, importer,
// exporter. Les écrans lisent ses $state et appellent ses fonctions ; rien d'autre ne touche au projet.
import { ERREURS, type MsgDeroule } from '../../gen/protocole';
import { reglage, TRANCHES, type IdReglage } from '../../gen/registre';
import {
  allumerLeContinu,
  appliquer,
  auMorceau,
  avecLeContinu,
  avecLesMacros,
  avecLesMacrosDOffice,
  caseQuiAttend,
  codeDeLaCase,
  compilerEcart,
  ecrireProjet,
  ErreurProjet,
  EtatsTropLourds,
  SamplesTropLourds,
  estUnKit,
  Historique,
  retourAu,
  lireProjet,
  messagesDesSons,
  nomDeLaPiste,
  placeDeLaTranche,
  projetNeuf,
  quitteLaConsole,
  teinteDeLaPiste,
  trancheALaPlace,
  TRANCHES_DE_PISTE,
  valeurDe,
  type Adresse,
  type Case,
  type Json,
  type Messages,
  type Operation,
  type Projet,
  type Reglages,
  type TeinteDePiste,
  VARIATION_DE_LA_SCENE,
} from '../../modele';
import type {
  DemandeDestination,
  DemandeExport,
  Echec,
  FichierEcrit,
  FichierLu,
  MessageDeLInterface,
  SonLu,
  Pont,
  ProjetAEcrire,
  Recent,
  Resultat,
} from '../../pont/api';
import { CADRE } from '../textes/cadre';
import { CLAVIERS } from '../textes/claviers';
import { COMPO_MACROS } from '../textes/compo-macros';
import { COQUE } from '../textes/coque';
import { GARDE } from '../textes/garde';
import { FUTS_SAMPLE } from '../textes/futs-sample';
import { SUITES } from '../textes/compose-suites';
import { SIMPLE_PLUGINS } from '../textes/simple-plugins';
import { capturer } from './capture';
import { Claviers } from './claviers.svelte';
import { Demande } from './demande';
import { projetVide } from './departs';
import { Impressions } from './impressions.svelte';
import { Jeu } from './jeu.svelte';
import type { Magasin } from './magasin.svelte';
import { magasin } from './magasin.svelte';
import { Niveaux } from './niveaux.svelte';
import { Plugins } from './plugins.svelte';
import { Prises } from './prises.svelte';
import { Regards } from './regards.svelte';
import { futsQuiSEntendent, parLaScene, quiJouent, sEntendent } from './vues';

/** Ce que montre la fenêtre sous la barre : une piste et ses onglets, ou une page à elle seule. */
export type Page = 'piste' | 'mixage' | 'importer';
export const ONGLETS = ['son', 'modulation', 'effets', 'pas', 'sonotheque'] as const;
export type Onglet = (typeof ONGLETS)[number];

/** Ce que l'app annonce, sous la barre. */
export interface Annonce {
  texte: string;
  erreur: boolean;
}

/** Un projet de la DS qu'on écoute avant de l'importer : il joue à la place du projet ouvert. */
export interface Ecoute {
  /** Ce qui le distingue dans sa liste. */
  cle: string;
  projet: Projet;
  sds: Uint8Array;
}

/** Le rang d'une scène qui n'existe pas : rien n'attend, ou la fin du morceau. */
const AUCUNE = 255;
/** Une bonne nouvelle s'efface seule ; une mauvaise attend qu'on la ferme. */
const DUREE_ANNONCE = 6000;

/** Le temps que le fader descende avant de changer un son, et que les voix se posent après, en ms : dix et vingt
 * suffisent au moteur, le reste est au lot des envois (17 ms). */
const SOURDINE = { avant: 30, apres: 40 } as const;

/** Ce que l'app tient avant qu'un morceau n'arrive : personne ne le voit (feuilles/depart/ouvrir.ts en ouvre un avant que
 * la fenêtre ne se montre). Un morceau neuf, lui, a ses sons et ses retours : nouveau(). */
const neuf = (): Projet => avecLesMacrosDOffice(projetNeuf(''));

/** Les messages d'un projet : le modèle n'en fait que de ceux que l'interface a le droit d'envoyer. */
const pourLeMoteur = (m: Messages): readonly MessageDeLInterface[] => m as readonly MessageDeLInterface[];

/** Pourquoi un morceau qui s'enregistre seul doit changer d'endroit. */
const AILLEURS: readonly Echec['raison'][] = ['carte_ds', 'interdit', 'absent'];

/** Ce que veut savoir celui qui tient une prise. */
export interface Prise {
  /** Cette opération va se faire ; le morceau est encore celui d'avant elle. */
  readonly avantDeFaire: (o: Operation, geste: number | undefined) => void;
  /** On vient de défaire : ce que la prise avait écrit n'y est plus. */
  readonly defaite: () => void;
}

export class Atelier {
  // Le projet
  projet = $state.raw<Projet>(neuf());
  /** Le point de retour (S724) : le morceau tel qu'on l'a posé. Il est à l'app : rien ne l'écrit, un autre morceau
   * l'oublie. */
  point = $state.raw<Projet | null>(null);
  /** Ce qui ramène le morceau à ce point ; null : pas de point, ou rien n'en a bougé. */
  readonly retour = $derived.by(() => (this.point === null ? null : retourAu(this.point, this.projet)));
  /** Son fichier ; null : il n'en a pas encore. */
  fichier = $state.raw<{ chemin: string; nom: string; marque?: string } | null>(null);
  modifie = $state(false);
  /** Le morceau s'enregistre seul, dans le dossier de l'app (S650, seul.svelte.ts) : rien ne se demande plus. */
  seul = $state(false);
  /** Un morceau d'exemple est prêté à la place du nôtre (le tour, S829) : rien ne s'en écrit. */
  enVisite = $state(false);
  /** Ce qui s'annonce quand on demande d'enregistrer le morceau prêté. */
  private nonEcrit = '';
  aAnnuler = $state.raw<Operation | null>(null);
  aRefaire = $state.raw<Operation | null>(null);

  // Ce que montre l'écran
  page = $state<Page>('piste');
  /** La piste choisie : sa tranche. Retirée, une autre prend la suite ; sans aucune piste, plus rien n'y est. */
  piste = $state(0);
  onglet = $state<Onglet>('son');
  /** Ce que les écrans gardent avec le projet, en plus de la piste et de l'onglet : les pages, les voies, les vues
   * (garder.ts). Il s'enregistre, ne s'annule pas, et ne dit pas le projet modifié. */
  ecran = $state.raw<Reglages>({});
  annonce = $state.raw<Annonce | null>(null);

  // Ce qui se passe
  ecoute = $state.raw<Ecoute | null>(null);
  /** Ce qu'on fait entendre sans le charger (la sonothèque) : le moteur joue ce projet-là, le nôtre n'en sait rien. */
  get essai(): Projet | null {
    return this.essaiMontre;
  }
  set essai(projet: Projet | null) {
    this.essaiTenu = projet;
    this.essaiMontre = projet;
  }
  private essaiMontre = $state.raw<Projet | null>(null);
  /** Le même, hors de Svelte : ce que lit « finirEssai », qu'un écran appelle aussi en se fermant. */
  private essaiTenu: Projet | null = null;
  exporte = $state(false);
  /** Où en est le morceau qu'on lit scène après scène, ou là où il s'est arrêté ; null : on ne l'a pas encore lu. */
  deroule = $state.raw<MsgDeroule | null>(null);
  readonly jeu: Jeu;
  readonly niveaux = new Niveaux();
  /** Les claviers MIDI, et l'horloge. */
  readonly claviers: Claviers;
  /** Ce qu'on vient de jouer à la main, prêt à se poser dans les pas. */
  readonly prises = new Prises();
  /** Les plugins d'effet du Mac : ceux du morceau, et la liste. */
  readonly plugins: Plugins;
  /** Les bras imprimés (S642) : LISEZMOI.md, « Les bras imprimés ». */
  readonly impressions: Impressions;
  /** Ce que les écrans regardent du moteur (regarder.svelte.ts). */
  readonly regards: Regards;
  readonly aCapturer = $derived.by(() => this.ecoute === null && (this.prises.nombres[this.piste] ?? 0) > 0);

  /** Le nom que porte la fenêtre : celui du fichier, sinon celui du projet. */
  readonly titre = $derived(this.fichier?.nom ?? (this.projet.nom === '' ? CADRE.sansTitre : this.projet.nom));
  /** Le projet qu'on entend : celui qu'on écoute avant de l'importer, ou celui qui est ouvert. */
  readonly entendu = $derived(this.ecoute?.projet ?? this.projet);
  /** La piste choisie est-elle un kit : la batterie, ou une autre piste qui en est un ? */
  readonly kit = $derived.by(() => this.estUnKit(this.piste));
  /** Les pistes dans l'ordre de leurs places : la tranche de la place 1, celle de la place 2… */
  readonly places = $derived(this.projet.places);
  readonly joue = $derived.by(() => this.magasin.position?.lecture === 1);
  /** C'est le morceau qui joue, scène après scène, et non la boucle. */
  readonly joueLeMorceau = $derived(this.joue && this.deroule?.lecture === 1);
  /** D'où le morceau repart : là où il s'est arrêté ; de son début s'il est allé au bout, ou si la scène n'est plus là. */
  readonly reprise = $derived.by((): { scene: number; mesure: number } => {
    const d = this.deroule;
    const la = d !== null && d.fini === 0 && d.mesures > 0 && d.scene < this.valeur(auMorceau('morceau.nb_scenes'));
    return la ? { scene: d.scene, mesure: d.mesure } : { scene: 0, mesure: 0 };
  });
  /** La scène lancée à la main, qui attend son départ ; null : aucune. Celle qui suivra d'elle-même n'en est pas une. */
  readonly demandee = $derived.by((): number | null => {
    if (!this.joue || this.ecoute !== null) return null;
    const d = this.joueLeMorceau ? this.deroule : null;
    const rang =
      d === null ? (this.magasin.position?.scene_suivante ?? AUCUNE) : d.demandee === 1 ? d.suivante : AUCUNE;
    return rang === AUCUNE ? null : rang;
  });

  /** Ce que le moteur dit jouer, coupures et scène comprises. Pendant une écoute, il joue un autre projet. */
  private readonly jouent = $derived.by(() => {
    const { jouent, jouentSuite: suite } = this.magasin;
    if (this.ecoute !== null || jouent === null) return null;
    // Par tranche : entre les cinq premières pistes et les pistes de plus, les retours et le général laissent un trou.
    const pistes = [...jouent.pistes];
    suite?.pistes.forEach((joue, i) => (pistes[suite.premiere + i] = joue));
    return { pistes, futs: jouent.futs };
  });
  /** Les pistes, par tranche : s'entendent-elles ? Tant que le moteur ne l'a pas dit, d'après le projet seul. */
  readonly entendues = $derived.by(() => sEntendent(this.projet, this.jouent?.pistes));
  /** Celles qui jouent, même quand un retour écouté seul fait taire leur son direct : ce que garde une scène. */
  readonly quiJouent = $derived.by(() => quiJouent(this.projet, this.jouent?.pistes));
  /** Les huit fûts, la piste de la batterie mise à part. */
  readonly futsEntendus = $derived.by(() => futsQuiSEntendent(this.projet, this.jouent?.futs));

  /** Combien de lieux montrés lisent le morceau plutôt que la boucle. Un champ ordinaire : un lieu qui s'en va quand le
   * suivant arrive relirait d'un $state le compte d'avant eux deux, et emporterait le suivant avec lui. */
  private meneurs = 0;
  private mene = $state(false);
  /** D'où part « lire », là où un lieu mène le morceau et le dit ; null : d'où il s'est arrêté. */
  private dOu: (() => number) | null = null;
  /** Le projet qu'on a dit abandonner en laissant la place au départ : il ne se redemande pas. */
  private abandonne: Projet | null = null;
  /** Par tranche, le dernier changement fait en sourdine ; rien : le fader est à sa place. */
  private readonly sourdines: ({ readonly bas: Promise<void> } | undefined)[] = [];
  /** La lecture demandée à un moteur qui n'est pas encore là : le premier qui vient la commence. */
  private aLire = false;
  /** L'export en cours est celui des pistes. */
  private enPistes = false;

  /** Les gestes faits chez un plugin pendant la dernière prise. */
  private readonly gestesDePrise = new Set<number>(); // eslint-disable-line svelte/prefer-svelte-reactivity
  /** Une prise ouverte (ouvrirUnePrise) : ce qui se fait d'ici sa fin n'est qu'une annulation. */
  private prise: (Prise & { readonly nom: string }) | null = null;
  private nbPrises = 0;
  /** Le morceau devait s'enregistrer pendant la prise : il le fera à sa fin. */
  private aEcrire = false;

  private h = new Historique(neuf());
  private pont: Pont | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  constructor(readonly magasin: Magasin) {
    // Ce qu'on a joué dans une section qu'on a retirée ne s'écrit nulle part : on le dit.
    this.prises.auPerdre = (n) => this.annoncer(SUITES.partie(n), true);
    this.jeu = new Jeu((m) => magasin.envoyer(m));
    this.claviers = new Claviers(this);
    this.regards = new Regards(magasin);
    this.plugins = new Plugins({
      projet: () => this.h.projet,
      leNotre: () => this.ecoute === null && this.essaiTenu === null,
      envoyer: (x) => magasin.envoyer(x),
      faire: (o, geste) => {
        // Un état relu une fois la prise fermée, d'un geste qu'elle a eu : il en est, « défaire » n'en compte pas un de plus.
        const deLaPrise = geste !== null && this.prise === null && this.gestesDePrise.has(geste);
        if (geste !== null && !(deLaPrise && o.op === 'garder_etat')) {
          if (this.prise !== null) this.gestesDePrise.add(geste);
          this.prise?.avantDeFaire(o, geste);
          this.h.faire(o, this.prise?.nom ?? `geste ${geste}`);
        } else if (o.op === 'garder_etat') this.h.completer(o);
        this.suivre();
      },
      operer: (o) => this.faire(o),
      poser: (tranche, emplacement, effet) => this.faire({ op: 'poser_effet', tranche, emplacement, effet }),
      nomDe: (tranche) => this.nomDe(tranche),
      annoncer: (texte, erreur) => this.annoncer(texte, erreur),
      manque: (id, comment) => this.impressions.manque(id, comment),
      reessayer: (trouves) => this.impressions.reessayer(trouves),
    });
    this.impressions = new Impressions({
      projet: () => this.projet,
      leNotre: () => this.ecoute === null && this.essaiTenu === null,
      envoyer: (x) => magasin.envoyer(x),
      relire: () => this.plugins.relire(),
      muets: (tranche) => this.plugins.muets(this.h.projet, tranche).map((x) => x.nom),
      operer: (o) => this.faire(o),
      jouerSur: (machine, dire) => {
        if (dire) this.finirEssai();
        const messages = this.h.jouerSur(machine);
        if (dire) this.dire(messages);
      },
    });
  }

  /** Relie l'app à la fenêtre, avant le magasin ; rend de quoi la délier. */
  brancher(pont: Pont): () => void {
    this.pont = pont;
    const m = this.magasin;
    m.projetEntier = () => {
      const lecture: MessageDeLInterface[] = this.aLire ? [{ type: 'transport', lecture: 1, mesure: 0 }] : [];
      this.aLire = false;
      return [...pourLeMoteur(this.h.tout()), ...this.claviers.messages(), ...this.regards.messages(), ...lecture];
    };
    const fins = [
      m.auChangement(() => this.moteurNeuf()),
      m.entendre(this.niveaux.prendre),
      m.entendre(this.claviers.prendre),
      m.entendre(this.prises.prendre),
      m.entendre(this.plugins.prendre),
      m.entendre(this.impressions.prendre),
      m.suivreEnvois(this.plugins.envoye),
      m.entendre((x) => {
        if (x.type === 'erreur') this.erreurDuMoteur(x.code);
        else if (x.type === 'son_ecarte') this.annoncer(GARDE.ecarte(this.nomDe(x.tranche)), true);
        else if (x.type === 'deroule') this.deroule = x;
        else if (x.type === 'position') this.entendreLaReponse();
        else if (x.type === 'note_jouee') this.jeu.entendre(x, this.piste, this.estUnKit(x.tranche));
        else if (x.type === 'export_fini') this.exportFini(x.ok === 1, x.ok === 1 ? x.chemin : x.texte);
      }),
      // Écrire le morceau couperait la prise en deux annulations : il s'écrit dès qu'elle est finie.
      pont.document.suivreFermeture(() => {
        if (this.prise === null) return this.enregistrer();
        this.aEcrire = true;
        return Promise.resolve(false);
      }),
    ];
    const ailleurs = pont.morceaux?.suivre(() => void this.relireAilleurs());
    if (ailleurs !== undefined) fins.push(ailleurs);
    if (pont.morceaux !== undefined) this.impressions.surUnTelephone();
    this.suivre();
    return () => {
      for (const f of fins) f();
      m.projetEntier = null;
      this.pont = null;
      clearTimeout(this.minuterie);
    };
  }

  // Les pistes

  /** La place de cette tranche, de 1 à 8 ; null : elle ne porte aucune piste. */
  placeDe(tranche: number): number | null {
    return placeDeLaTranche(this.projet, tranche);
  }
  /** La tranche de la piste à cette place, de 1 à 8 ; null : la place est libre. */
  trancheDe(place: number): number | null {
    return trancheALaPlace(this.projet, place);
  }
  /** Cette piste est-elle un kit, huit fûts et leurs frappes ? La tranche de la batterie en est toujours un. */
  estUnKit(tranche: number): boolean {
    return estUnKit(tranche, this.projet.pistes[tranche]);
  }
  /** Le nom d'une piste, d'un retour ou du général. */
  nomDe(tranche: number): string {
    return nomDeLaPiste(this.projet, tranche) || (TRANCHES[tranche]?.nom ?? '');
  }
  /** La teinte d'une piste ; null : il n'y en a pas à cette tranche. */
  teinteDe(tranche: number): TeinteDePiste | null {
    return teinteDeLaPiste(this.projet, tranche);
  }

  // Régler

  valeur(adresse: Adresse): number {
    return valeurDe(this.projet, adresse);
  }

  /** Une opération sur le projet. « geste » : le numéro que donnent les composants, une annulation par numéro. Le
   * coupe-continu du général suit le côté des pistes (modele/continu.ts) ; un son qui arrive sans macros reçoit les
   * siennes, et une piste de la console passe à l'Atelier quand on tourne une macro (modele/macros.ts). */
  faire(o: Operation, geste?: number): void {
    this.finirEssai();
    this.prise?.avantDeFaire(o, geste);
    const avant = this.h.projet;
    let entiere: Operation;
    try {
      entiere = avecLesMacros(avant, o);
      this.dire(
        this.h.faire(
          avecLeContinu(avant, entiere),
          this.prise?.nom ?? (geste === undefined ? undefined : `geste ${geste}`),
        ),
      );
    } catch (e) {
      // Dupliquer une piste dont les plugins pèsent lourd : le morceau ne se rouvrirait plus.
      if (!(e instanceof EtatsTropLourds)) throw e;
      this.annoncer(e instanceof SamplesTropLourds ? FUTS_SAMPLE.lourd : SIMPLE_PLUGINS.annonces.piste, true);
      return;
    }
    // Elle y passe sans qu'on l'ait demandé : on le dit.
    if (entiere === o || !(o.op === 'regler' || o.op === 'verrouiller')) return;
    const tranche = o.op === 'regler' ? o.adresse.tranche : o.tranche;
    if (quitteLaConsole(avant, this.h.projet, tranche))
      this.annoncer(COMPO_MACROS.annonces.aLAtelier(this.nomDe(tranche)));
  }
  regler(adresse: Adresse, valeur: number, geste?: number): void {
    this.faire({ op: 'regler', adresse, valeur }, geste);
  }
  /** Ce que la scène qui joue fait de cette piste contre son muet. */
  parLaScene(tranche: number): 'joue' | 'coupe' | null {
    return parLaScene(this.projet, this.jouent?.pistes ?? [], tranche);
  }
  basculer(tranche: number, id: IdReglage): void {
    const adresse = { tranche, rang: 0, id };
    this.regler(adresse, this.valeur(adresse) === 0 ? 1 : 0);
  }
  poserLePoint(): void {
    this.point = this.projet;
  }
  /** Tout le morceau revient au point, d'une seule annulation, sans que la lecture s'arrête. */
  revenirAuPoint(): void {
    if (this.retour !== null) this.faire(this.retour);
  }
  /** Le numéro de la scène de chaque place : il la suit où qu'elle aille (Historique.scenes). */
  get numerosDesScenes(): readonly number[] {
    return this.h.scenes;
  }
  annuler(): void {
    this.finirEssai();
    this.prise?.defaite();
    this.dire(this.h.annuler());
  }
  refaire(): void {
    this.finirEssai();
    this.dire(this.h.retablir());
  }

  /**
   * Ouvre une prise (REC) : tout ce qui se fait jusqu'à ce qu'on la ferme, d'où que ça vienne, n'est qu'une annulation.
   * Rend de quoi la fermer. Défaire pendant une prise en retire tout ce qu'elle a écrit ; elle continue. Un autre morceau
   * ouvert la ferme.
   */
  ouvrirUnePrise(p: Prise): () => void {
    const moi = { ...p, nom: `prise ${++this.nbPrises}` };
    this.gestesDePrise.clear();
    this.prise = moi;
    return () => {
      if (this.prise !== moi) return;
      this.prise = null;
      this.h.finirGeste();
      if (!this.aEcrire) return;
      this.aEcrire = false;
      void this.enregistrer();
    };
  }

  /**
   * Fait entendre ce que ferait cette opération, sans la faire : ni le projet ni son historique ne la voient.
   * Toute autre action sur le projet la défait d'abord. On entend ce que donnerait « Charger », coupe-continu compris.
   */
  essayer(o: Operation): void {
    if (this.ecoute !== null) return;
    const entiere = avecLesMacros(this.projet, o);
    const vise = appliquer(this.projet, avecLeContinu(this.projet, entiere)).projet;
    if (this.magasin.envoyer(...pourLeMoteur(compilerEcart(this.essai ?? this.projet, vise, this.impressions.machine))))
      this.essai = vise;
  }
  /**
   * Rend au moteur le projet tel qu'il est. La feuille des sons l'appelle aussi en se fermant, et Svelte montre au
   * démontage d'un écran l'état d'avant ce qui l'a fermé : après « Choisir », l'essai y paraît encore en cours et le
   * projet celui d'avant, et c'est l'ancien son que le moteur retrouverait. L'essai et le projet se lisent donc hors de
   * Svelte : celui qu'on tient, et celui de l'historique.
   */
  finirEssai(): void {
    const essai = this.essaiTenu;
    if (essai === null) return;
    this.essai = null;
    this.magasin.envoyer(...pourLeMoteur(compilerEcart(essai, this.h.projet, this.impressions.machine)));
  }

  /**
   * Change le son d'une piste sans claquement. Sous une note tenue, d'autres oscillateurs, une autre forme d'onde ou
   * d'autres effets lâchent une bouffée d'aigus (−40 à −55 dB, mesuré) : le fader de la piste descend, le son change,
   * le fader revient. Rien ne s'en écrit dans le morceau. Pendant ce temps, un autre changement de la même piste
   * la prolonge. Rendue : la piste s'entend de nouveau.
   */
  async enSourdine(tranche: number, changer: () => void | Promise<void>): Promise<void> {
    const r = reglage('tranche.volume');
    const fader = (valeur: number): boolean =>
      this.magasin.envoyer({ type: 'reglage', tranche, rang: 0, id: r.code, valeur });
    const attendre = (ms: number): Promise<void> => new Promise((suite) => setTimeout(suite, ms));
    const deja = this.sourdines[tranche];
    if (deja === undefined) fader(r.min);
    const moi = { bas: deja?.bas ?? attendre(SOURDINE.avant) };
    this.sourdines[tranche] = moi;
    await moi.bas;
    try {
      await changer();
    } finally {
      // Ce qui vient de changer a pu ramener le fader dans le même lot : le bas a le dernier mot.
      fader(r.min);
      await attendre(SOURDINE.apres);
      // Un autre changement est venu depuis : c'est lui qui le remontera.
      if (this.sourdines[tranche] === moi) {
        this.sourdines[tranche] = undefined;
        fader(valeurDe(this.essaiTenu ?? this.h.projet, { tranche, rang: 0, id: r.id }));
      }
    }
  }

  /** Le tempo, au dixième : ce que montre la barre est ce qui joue, et ce qui s'enregistre. */
  reglerTempo(bpm: number, geste: number): void {
    this.regler(auMorceau('morceau.tempo'), Math.round(bpm * 10) / 10, geste);
  }

  /** Pendant une écoute, le moteur joue un autre projet : le nôtre lui sera redonné en entier après. */
  private dire(messages: Messages): void {
    if (this.ecoute === null) this.magasin.envoyer(...pourLeMoteur(messages));
    this.suivre();
  }

  /** Ce que l'écran et l'app savent du projet, après chaque changement. */
  private suivre(): void {
    const avant = this.projet;
    this.projet = this.h.projet;
    this.garderUnePiste(avant);
    this.modifie = this.h.modifie;
    this.aAnnuler = this.h.aAnnuler;
    this.aRefaire = this.h.aRetablir;
    this.claviers.direLesPorts();
    this.direLeDocument();
  }
  private direLeDocument(): void {
    const seul = this.seul ? { seul: true } : {};
    const modifie = this.modifie && !this.enVisite;
    this.pont?.document.dire({ nom: this.titre, chemin: this.fichier?.chemin ?? null, modifie, ...seul });
  }
  /** La fenêtre qu'on montre enregistre-t-elle d'elle-même ? */
  enregistrerSeul(oui: boolean): void {
    this.seul = oui && this.pont?.dossier !== undefined;
    this.direLeDocument();
  }

  /** La piste choisie vient de s'en aller : celle qui a pris sa place, ou la dernière. La première piste d'un projet qui
   * n'en avait plus. Une tranche vide qu'on a choisie exprès (la bande en montre) le reste. */
  private garderUnePiste(avant: Projet): void {
    if (this.placeDe(this.piste) !== null) return;
    const place = avant.places.length === 0 ? 1 : placeDeLaTranche(avant, this.piste);
    const autre = place === null ? null : this.trancheDe(Math.min(place, this.places.length));
    if (autre === null) return;
    this.piste = autre;
    this.claviers.direPiste();
  }

  // Jouer

  /** Lire, arrêter, lancer une scène : ce qu'on vient de demander, que le moteur n'a pas encore dit (demande.ts). */
  private readonly lectureDite = new Demande<boolean>();
  private readonly sceneDite = new Demande<number | null>();
  /** Pour décider d'un geste, jamais pour dessiner : « joue », et ce qu'on vient d'en demander. */
  private readonly vaJouer = (): boolean => this.lectureDite.ou(this.joue);
  /** De même, pour « demandee » : la scène qui attend, même lancée à l'instant. */
  readonly sceneQuiPart = (): number | null => this.sceneDite.ou(this.demandee);
  /** Le moteur vient de parler : ce qu'il confirme n'est plus à retenir. */
  private entendreLaReponse(): void {
    this.vaJouer();
    this.sceneQuiPart();
  }

  lire(): void {
    if (!this.magasin.envoyer({ type: 'transport', lecture: 1, mesure: 0 })) return;
    this.lectureDite.dire(true);
    this.niveaux.recommencer();
  }
  arreter(): void {
    this.aLire = false;
    if (this.ecoute !== null) return this.finirEcoute();
    if (this.magasin.envoyer({ type: 'transport', lecture: 0, mesure: 0 })) this.lectureDite.dire(false);
  }
  /** Lire et arrêter : la barre, la barre d'espace. Ce qui se lit est la boucle, sauf là où un lieu mène le morceau. */
  basculerLecture(): void {
    if (this.vaJouer()) this.arreter();
    else if (this.meneLeMorceau) this.lireLeMorceau(this.dOu?.());
    else this.lire();
  }
  /** Lire, et rien d'autre : redemandé pendant qu'elle joue, ou aussitôt après, cela ne l'arrête pas (le « Play » d'un
   * contrôleur). */
  faireJouer(): void {
    if (!this.vaJouer()) this.basculerLecture();
  }
  /** « Lire » lit-il le morceau, scène après scène, plutôt que la boucle ? */
  get meneLeMorceau(): boolean {
    return this.mene;
  }
  /** Un lieu qui joue le morceau (Jouer) le dit en arrivant : « lire » lit alors ses scènes à la suite, et non la
   * boucle. « dOu » : la scène du début de laquelle il part, à chaque fois (COMPOSE). Rend de quoi le retirer :
   * $effect(() => atelier.menerLeMorceau()). */
  menerLeMorceau(dOu: (() => number) | null = null): () => void {
    this.mene = ++this.meneurs > 0;
    if (dOu !== null) this.dOu = dOu;
    let fini = false;
    return () => {
      if (!fini) this.mene = --this.meneurs > 0;
      if (this.dOu === dOu) this.dOu = null;
      fini = true;
    };
  }
  /** Lit le morceau, scène après scène, depuis cette mesure de cette scène ; sans rien : d'où il s'est arrêté. */
  lireLeMorceau(scene?: number, mesure = 0): void {
    this.finirEcoute();
    const ou = scene === undefined ? this.reprise : { scene, mesure };
    if (!this.magasin.envoyer({ type: 'lire_deroule', ...ou })) return;
    this.lectureDite.dire(true);
    this.niveaux.recommencer();
  }
  /** Lance une scène : elle attend la mesure que dit « morceau.depart », et la relancer pendant qu'elle attend
   * l'annule. À l'arrêt, le morceau part d'elle, tout de suite. */
  lancerScene(scene: number): void {
    if (!this.vaJouer() || this.ecoute !== null) return this.lireLeMorceau(scene);
    const attend = this.sceneQuiPart();
    if (this.magasin.envoyer({ type: 'scene', scene })) this.sceneDite.dire(attend === scene ? null : scene);
  }

  /** Lance cette scène à la prochaine barre, quoi que dise « morceau.depart » : les sections de COMPOSE. Redemandée, elle attend
   * toujours ; à l'arrêt, comme lancerScene. */
  lancerLaSection(scene: number): void {
    if (!this.vaJouer() || this.ecoute !== null) return this.lireLeMorceau(scene);
    if (this.magasin.envoyer({ type: 'section_lancer', scene })) this.sceneDite.dire(scene);
  }

  /** Lance une variation de cette piste (S510), de 0 à 3 : à la mesure que dit « morceau.depart », tout de suite à
   * l'arrêt ; redemandée pendant qu'elle attend, elle s'annule. null : la piste revient à ce que dit sa scène. Rien ne
   * s'en écrit au morceau : ce qu'elle joue d'elle-même est « motif.depart ». */
  lancerVariation(tranche: number, variation: number | null): void {
    if (this.ecoute !== null) return;
    this.magasin.envoyer({ type: 'piste_variation', tranche, variation: variation ?? VARIATION_DE_LA_SCENE });
  }

  /** Lance une case de scène pour cette seule piste, sans qu'aucune scène parte : une lettre, de 0 à 7, et elle joue même
   * si sa scène la tait ; 'rien', et elle se tait ; null, et elle revient à ce que dit sa scène. Les règles de
   * lancerVariation, et la même attente : la dernière demande remplace l'autre, la même s'annule. La prochaine scène qui
   * part emporte tout. Rien ne s'en écrit au morceau. */
  lancerLaCase(tranche: number, quoi: Case): void {
    if (this.ecoute !== null) return;
    this.magasin.envoyer({ type: 'piste_case', tranche, quoi: codeDeLaCase(quoi) });
  }
  /** La case qui attend cette piste, et la mesure du morceau où elle partira (celle que compte position.mesure) ; null :
   * aucune. Une variation seule n'y est pas : magasin.variations dit la lettre qui attend, d'une case ou non. */
  caseEnAttente(tranche: number): { readonly quoi: Case; readonly mesure: number } | null {
    const i = TRANCHES_DE_PISTE.indexOf(tranche);
    const quoi = caseQuiAttend(this.magasin.cases?.attendent[i] ?? AUCUNE);
    return quoi === undefined ? null : { quoi, mesure: this.magasin.cases?.mesures[i] ?? 0 };
  }

  /** À l'arrêt, le morceau repartira du début de cette scène (« reprise ») : comme s'il s'y était arrêté. */
  partirDe(scene: number): void {
    const n = this.valeur(auMorceau('morceau.nb_scenes'));
    if (this.joue || !Number.isInteger(scene) || scene < 0 || scene >= n) return;
    const mesures = this.valeur(auMorceau('scene.cycle', scene));
    const suivante = scene + 1 < n ? scene + 1 : AUCUNE;
    const arret = { lecture: 0, fini: 0, demandee: 0, mesure: 0, pas_scene: 0 } as const;
    this.deroule = { type: 'deroule', ...arret, scene, mesures, suivante, reste: mesures };
  }

  /** Fait entendre un projet de la DS tel que la DS le joue, à la place du projet ouvert. */
  ecouter(e: Ecoute): void {
    this.finirEssai();
    this.jeu.toutLacher();
    const parti = this.magasin.envoyer(
      ...messagesDesSons(e.projet.origine),
      { type: 'ds_projet', sds: e.sds },
      { type: 'transport', lecture: 1, mesure: 0 },
    );
    if (!parti) return;
    this.ecoute = e;
    this.lectureDite.dire(true);
    this.niveaux.recommencer();
  }
  /** Rend le moteur au projet ouvert. */
  finirEcoute(): void {
    if (this.ecoute === null) return;
    this.ecoute = null;
    this.toutDire();
  }
  private toutDire(): void {
    if (!this.magasin.envoyer({ type: 'transport', lecture: 0, mesure: 0 }, ...pourLeMoteur(this.h.tout()))) return;
    // Un morceau ouvert arrête la lecture : « lire » demandé avant que le moteur le dise doit la relancer.
    this.lectureDite.dire(false);
    this.sceneDite.dire(null);
  }

  private moteurNeuf(): void {
    this.ecoute = null;
    // Le moteur neuf reçoit le projet : rien à défaire.
    this.essai = null;
    this.deroule = null;
    this.jeu.oublier();
    this.prises.recommencer();
    this.claviers.oublier();
    this.niveaux.eteindre();
    this.plugins.moteurNeuf();
    this.impressions.moteurNeuf();
    // Un export est une affaire du moteur : tombé, il ne dira jamais qu'il a fini.
    if (this.exporte) this.annoncer(CADRE.annonces.exportCoupe, true);
    this.exporte = false;
  }
  private erreurDuMoteur(code: number): void {
    if (code === ERREURS.sortie) this.annoncer(CADRE.annonces.sortie, true);
    else if (code === ERREURS.projet_ds) this.annoncer(CADRE.annonces.projetDs, true);
    else if (code === ERREURS.verrous) this.annoncer(CADRE.annonces.verrous, true);
    else if (code === ERREURS.plugin) this.annoncer(SIMPLE_PLUGINS.annonces.etat, true);
  }

  /** Pose dans les pas de la piste ce qu'on vient d'y jouer pendant la lecture : une seule annulation. */
  capturer(): void {
    if (!this.aCapturer) return;
    const ici = this.magasin.position?.pas_morceau ?? 0;
    const prise = capturer(this.projet, this.piste, this.prises.retirer(this.piste), ici);
    if (prise === null) return;
    this.faire(prise.operation);
    this.annoncer(CLAVIERS.capture(prise.pas, this.nomDe(this.piste)));
  }

  // Montrer

  choisirPiste(tranche: number): void {
    this.finirEssai();
    this.piste = tranche;
    this.claviers.direPiste();
    this.aller('piste');
  }
  aller(page: Page): void {
    this.finirEssai();
    if (page !== 'importer') this.finirEcoute();
    this.page = page;
  }

  /** Garde un état d'écran avec le projet. « cle » : « écran.quoi ». */
  noterEcran(cle: string, valeur: Json): void {
    if (JSON.stringify(this.ecran[cle]) !== JSON.stringify(valeur)) this.ecran = { ...this.ecran, [cle]: valeur };
  }

  /** Où l'on est dans le morceau : tout ce que les écrans gardent, la piste choisie et l'onglet. */
  readonly place = $derived.by((): Reglages => ({ ...this.ecran, piste: this.piste, onglet: this.onglet }));

  annoncer(texte: string, erreur = false): void {
    clearTimeout(this.minuterie);
    this.annonce = texte === '' ? null : { texte, erreur };
    if (!erreur && texte !== '') this.minuterie = setTimeout(() => (this.annonce = null), DUREE_ANNONCE);
  }
  private echouer(e: Echec): false {
    if (e.raison !== 'annule') console.warn(`${e.raison} : ${e.detail}`);
    // « annule » n'a pas de mot : l'utilisateur sait ce qu'il vient de faire.
    if (e.raison !== 'annule') this.annoncer(COQUE.fichiers[e.raison], true);
    return false;
  }

  // Les fichiers

  /** Le projet ouvert peut-il laisser sa place ? Demande, s'il serait perdu et qu'on n'a pas déjà dit l'abandonner. */
  async peutPartir(): Promise<boolean> {
    if (this.enVisite || !this.modifie || this.abandonne === this.h.projet || this.pont === null) return true;
    // Il s'écrit, sans rien demander ; s'il ne peut pas, la question vaut mieux que de le perdre.
    if (this.seul && (await this.enregistrer())) return true;
    const quoi = await this.pont.document.quoiFaire();
    return quoi === 'enregistrer' ? this.enregistrer() : quoi === 'abandonner';
  }
  /** Avant de montrer le départ. « Abandonner » se retient : ce qu'on y choisit ne le redemande pas, tant qu'on n'est
   * pas revenu au projet (reprendreLaPlace) et qu'il n'a pas changé. */
  async laisserLaPlace(): Promise<boolean> {
    const oui = await this.peutPartir();
    this.abandonne = oui && this.modifie ? this.h.projet : null;
    return oui;
  }
  /** Le départ s'est refermé sur le projet ouvert : de nouveau, il ne part pas sans demander. */
  reprendreLaPlace(): void {
    this.abandonne = null;
  }

  private poser(h: Historique, fichier: { chemin: string; nom: string; marque?: string } | null): void {
    this.jeu.toutLacher();
    this.ecoute = null;
    this.essai = null;
    this.deroule = null;
    this.abandonne = null;
    this.aLire = false;
    this.prise = null;
    this.aEcrire = false;
    this.point = null;
    this.enVisite = false;
    this.h = h;
    this.impressions.autreMorceau();
    this.fichier = fichier;
    this.ecran = h.projet.ecran;
    const { piste, onglet } = h.projet.ecran;
    const { places } = h.projet;
    this.piste = typeof piste === 'number' && places.includes(piste) ? piste : (places[0] ?? 0);
    this.onglet = ONGLETS.find((o) => o === onglet) ?? 'son';
    this.page = 'piste';
    this.prises.vider();
    this.plugins.autreMorceau();
    this.claviers.direPiste();
    this.annoncer('');
    this.niveaux.recommencer();
    this.suivre();
    this.toutDire();
  }

  /**
   * Prête un morceau d'exemple à la place de celui qui est ouvert (le tour, S829), sans y toucher : le nôtre garde son
   * fichier, ses annulations et l'endroit où l'on en était. Changé, il s'écrit d'abord ; s'il ne peut pas, rien ne se
   * prête. Rien de l'exemple ne s'écrit : « nonEcrit » le dit à qui le demande. Rend de quoi revenir au nôtre. Un autre
   * morceau ouvert pendant ce temps termine le prêt (enVisite), et revenir ne fait plus rien.
   */
  async preter(exemple: Projet, nonEcrit: string): Promise<(() => void) | null> {
    this.finirEssai();
    if (this.enVisite || (this.modifie && !(await this.enregistrer()))) return null;
    const { h, fichier, point, piste, onglet, page, ecran } = this;
    const prete = new Historique(exemple);
    this.poser(prete, null);
    this.enVisite = true;
    this.nonEcrit = nonEcrit;
    this.direLeDocument();
    return () => {
      if (this.h !== prete) return;
      this.poser(h, fichier);
      this.point = point;
      this.ecran = ecran;
      this.piste = piste;
      this.onglet = onglet;
      this.page = page;
      this.claviers.direPiste();
    };
  }

  /** Un morceau neuf à la place de celui qui est ouvert : « Empty », ou celui que fait un style (feuilles/depart/). Vrai :
   * il est ouvert. « lire » : il joue aussitôt, ou dès que le moteur est là. */
  async nouveau(faire: () => Promise<Projet> = projetVide, lire = false): Promise<boolean> {
    // Ses sons se lisent avant de demander : ensuite tout se fait d'un coup, sans que le projet ouvert ait pu changer.
    const projet = await faire();
    if (!(await this.peutPartir())) return false;
    // Rien n'y est à l'utilisateur : il compte comme enregistré tant qu'on n'y touche pas.
    this.poser(new Historique(projet), null);
    if (!lire) return true;
    this.lire();
    this.aLire = this.magasin.moteur.etat !== 'pret' && this.magasin.moteur.etat !== 'muet';
    return true;
  }

  /** Les derniers projets, sauf ceux qui ne sont plus là et celui qui est ouvert. */
  async recents(): Promise<Recent[]> {
    const tous = (await this.pont?.fichiers.recents()) ?? [];
    return tous.filter((r) => r.present && r.chemin !== this.fichier?.chemin);
  }

  async ouvrir(): Promise<void> {
    if (this.pont === null || !(await this.peutPartir())) return;
    const lu = await this.pont.fichiers.ouvrir();
    if (lu.ok) this.ouvrirLe(lu);
    else this.echouer(lu);
  }
  async rouvrir(chemin: string): Promise<void> {
    if (this.pont === null || !(await this.peutPartir())) return;
    const lu = await this.pont.fichiers.rouvrir(chemin);
    if (lu.ok) this.ouvrirLe(lu);
    else this.echouer(lu);
  }
  /** Ouvre un projet que l'app a lu, à la place de celui qui est ouvert : « peutPartir » d'abord. Vrai : il l'est.
   * « place » : où l'on en était, si on le sait mieux que le fichier (laisse.svelte.ts). */
  ouvrirLe(lu: FichierLu, place: Reglages = {}): boolean {
    try {
      const p = lireProjet(lu.texte);
      const h = new Historique({ ...p, ecran: { ...p.ecran, ...place } });
      this.poser(h, { chemin: lu.chemin, nom: lu.nom, ...(lu.marque === undefined ? {} : { marque: lu.marque }) });
      return true;
    } catch (e) {
      if (!(e instanceof ErreurProjet)) throw e;
      console.warn(e.message);
      this.annoncer(CADRE.projets[e.code], true);
      return false;
    }
  }

  /** Écrit le projet dans son fichier, ou demande où ; vrai : c'est écrit. */
  enregistrer(): Promise<boolean> {
    return this.aSonTour(() => this.ecrire(false));
  }
  enregistrerSous(): Promise<boolean> {
    return this.aSonTour(() => this.ecrire(true));
  }
  /** Donne un autre nom au morceau, donc à son fichier. Sans fichier encore : c'est sous ce nom qu'il en aura un. */
  renommer(nom: string): Promise<boolean> {
    return this.aSonTour(async () => {
      const { fichier } = this;
      const dossier = this.pont?.dossier;
      if (fichier === null) {
        this.faire({ op: 'nommer', cible: { quoi: 'projet' }, nom });
        return true;
      }
      if (dossier === undefined) return false;
      const r = await dossier.renommer(fichier.chemin, nom);
      if (!r.ok) return this.echouer(r);
      if (this.fichier === fichier) {
        this.fichier = { ...fichier, chemin: r.chemin, nom: r.nom };
        this.suivre();
      }
      return true;
    });
  }
  /** Rouvre la version d'avant à la place de celle-ci, qui devient à son tour celle d'avant (S650). */
  async revenir(): Promise<boolean> {
    // Ce qu'on quitte se garde entier.
    if (this.modifie && !(await this.enregistrer())) return false;
    return this.aSonTour(async () => {
      const { fichier } = this;
      const dossier = this.pont?.dossier;
      if (fichier === null || dossier === undefined) return false;
      const r = await dossier.revenir(fichier.chemin);
      if (!r.ok) return this.echouer(r);
      return this.fichier !== fichier || this.ouvrirLe(r, this.place);
    });
  }
  /** Une écriture à la fois : la suivante doit savoir où celle d'avant l'a mis, et ce qu'elle y a laissé (« marque »). */
  private aSonTour<T>(faire: () => Promise<T>): Promise<T> {
    const suite = this.enTrain++ === 0 ? faire() : this.ecritures.then(faire);
    this.ecritures = suite.then(
      () => void this.enTrain--,
      () => void this.enTrain--,
    );
    return suite;
  }
  private ecritures: Promise<void> = Promise.resolve();
  /** Combien d'écritures sont en route, ou attendent leur tour. */
  private enTrain = 0;

  private async ecrire(ailleurs: boolean): Promise<boolean> {
    const { pont } = this;
    if (pont === null) return false;
    if (this.enVisite) {
      this.annoncer(this.nonEcrit);
      return false;
    }
    const [h, titre, chemin] = [this.h, this.titre, ailleurs ? null : (this.fichier?.chemin ?? null)];
    // Ce que ses plugins valent maintenant ; un autre morceau ouvert pendant ce temps ne change pas celui qu'on écrit.
    const relu = this.plugins.relire();
    if (relu !== null) await relu;
    // (Pendant une prise, ni cela ni « enregistré » ne la coupe en deux annulations.)
    if (h === this.h && this.prise === null)
      for (const [cle, valeur] of Object.entries(this.place)) h.noterEcran(cle, valeur);
    const ecrit = h.projet;
    const texte = ecrireProjet(h === this.h ? { ...ecrit, ecran: { ...ecrit.ecran, ...this.place } } : ecrit);
    const r = await (ailleurs
      ? pont.fichiers.enregistrerSous(titre, texte)
      : this.poserLeTexte(pont, chemin, titre, texte));
    if (!r.ok) {
      this.echouer(r);
      // Le dossier ne répond pas : le morceau est à l'abri dans l'app, qui peut se fermer. Il reste à enregistrer.
      return r.raison === 'attend';
    }
    if (h === this.h) {
      // Changé pendant que la boîte était ouverte : ce qui est écrit n'est déjà plus le projet.
      this.ecritLa(r, h.projet === ecrit, this.prise !== null);
      if (r.replie === true) this.annoncer(CADRE.annonces.replie(r.nom), true);
      else this.annoncer(r.separe === true ? CADRE.annonces.separe(r.nom) : CADRE.annonces.enregistre(r.nom));
    }
    return true;
  }
  /** Là où il est ; sans fichier, dans le dossier de l'app s'il s'enregistre seul, sinon là que dit une boîte. */
  private async poserLeTexte(
    pont: Pont,
    chemin: string | null,
    titre: string,
    texte: string,
  ): Promise<Resultat<FichierEcrit>> {
    const dossier = this.seul ? pont.dossier : undefined;
    if (chemin === null)
      return dossier === undefined ? pont.fichiers.enregistrerSous(titre, texte) : dossier.ranger(titre, texte);
    const r = await pont.fichiers.enregistrer(chemin, texte, this.fichier?.marque);
    // Là où il est, on n'écrit pas (la carte d'une DS, un disque en lecture seule, ou parti) : il continue dans le dossier.
    if (r.ok || dossier === undefined || !AILLEURS.includes(r.raison)) return r;
    return dossier.ranger(titre, texte);
  }
  private ecritLa(r: FichierEcrit, lui: boolean, enPassant: boolean): void {
    this.fichier = { chemin: r.chemin, nom: r.nom, ...(r.marque === undefined ? {} : { marque: r.marque }) };
    if (lui) this.h.marquerEnregistre(enPassant);
    this.suivre();
  }

  /**
   * Écrit le morceau sans qu'on le demande (seul.svelte.ts) : rien ne s'annonce, et le geste qu'on tient reste entier. Pas
   * pendant une prise : elle s'écrit à sa fin. Rend « ecrit », « attend », ou pourquoi il n'a pas pu.
   */
  async ecrireEnPassant(): Promise<'ecrit' | 'separe' | 'attend' | Echec> {
    const { pont, h } = this;
    if (pont === null || this.enVisite || !this.modifie || this.enTrain > 0) return 'attend';
    if (this.prise !== null) {
      this.aEcrire = true;
      return 'attend';
    }
    return this.aSonTour(async () => {
      const { projet } = h;
      const texte = ecrireProjet({ ...projet, ecran: { ...projet.ecran, ...this.place } });
      const r = await this.poserLeTexte(pont, this.fichier?.chemin ?? null, this.titre, texte);
      if (!r.ok) return r;
      // Un autre morceau s'est ouvert pendant ce temps : le sien est écrit, et ne le regarde plus.
      if (h !== this.h) return 'ecrit';
      this.ecritLa(r, h.projet === projet, true);
      if (r.separe !== true) return 'ecrit';
      this.annoncer(CADRE.annonces.separe(r.nom));
      return 'separe';
    });
  }

  /** Le morceau ouvert a-t-il changé ailleurs, sur un autre appareil ? S'il n'a rien de neuf ici, on prend ce qui y est, sans
   * arrêter la musique. Vrai : il vient de changer. */
  async relireAilleurs(): Promise<boolean> {
    const { h, fichier } = this;
    // Le dossier du Mac, ou celui que partage une coque (S651).
    const lieu = this.pont?.dossier ?? this.pont?.morceaux;
    const aNous = (): boolean => h === this.h && this.fichier === fichier && !this.modifie && this.enTrain === 0;
    const libre = (): boolean => aNous() && this.prise === null && this.ecoute === null;
    if (lieu === undefined || fichier?.marque === undefined || !libre()) return false;
    const avant = h.projet;
    const r = await lieu.relire(fichier.chemin, fichier.marque);
    // Il a pu changer ici pendant la lecture : c'est alors en l'écrivant qu'on verra qu'il y en a deux.
    if (!r.ok || r.lu === null || !libre() || h.projet !== avant) return false;
    let projet: Projet;
    try {
      projet = lireProjet(r.lu.texte);
    } catch (e) {
      if (!(e instanceof ErreurProjet)) throw e;
      console.warn(`${r.lu.nom} : ${e.message}`);
      return false;
    }
    void this.pont?.dossier?.garderAvant(fichier.chemin, ecrireProjet(avant));
    this.finirEssai();
    this.h = new Historique({ ...projet, ecran: { ...projet.ecran, ...this.place } });
    this.h.jouerSur(this.impressions.machine);
    this.fichier = {
      chemin: r.lu.chemin,
      nom: r.lu.nom,
      ...(r.lu.marque === undefined ? {} : { marque: r.lu.marque }),
    };
    this.dire(compilerEcart(avant, this.h.projet, this.impressions.machine));
    this.annoncer(CADRE.annonces.relu(r.lu.nom));
    return true;
  }

  /** Ouvre un projet importé, chaque piste avec ses huit macros. Il n'a pas encore de fichier : il faudra l'enregistrer. */
  async ouvrirImporte(projet: Projet): Promise<boolean> {
    if (!(await this.peutPartir())) return false;
    this.poser(new Historique(avecLesMacrosDOffice(allumerLeContinu(projet)), false), null);
    return true;
  }

  /** Plusieurs projets importés d'un coup : chacun a son fichier, dans un dossier demandé ; le premier s'ouvre. */
  async ouvrirImportes(importes: readonly Projet[]): Promise<boolean> {
    const projets = importes.map((p) => avecLesMacrosDOffice(allumerLeContinu(p)));
    const [premier] = projets;
    if (premier === undefined || this.pont === null) return false;
    if (projets.length === 1) return this.ouvrirImporte(premier);
    if (!(await this.peutPartir())) return false;
    const aEcrire = projets.map((p) => ({ nom: p.nom === '' ? CADRE.sansTitre : p.nom, texte: ecrireProjet(p) }));
    const r = await (this.seul ? this.rangerTous(aEcrire) : this.pont.fichiers.enregistrerTous(aEcrire));
    if (!r.ok) return this.echouer(r);
    this.poser(new Historique(premier), r.fichiers[0] ?? null);
    this.annoncer(CADRE.annonces.importes(projets.length, r.dossier));
    return true;
  }

  /** Tous dans le dossier des morceaux, le premier en dernier : c'est lui qu'on rouvrira. */
  private async rangerTous(
    projets: readonly ProjetAEcrire[],
  ): Promise<Resultat<{ dossier: string; fichiers: FichierEcrit[] }>> {
    const fichiers: FichierEcrit[] = [];
    for (const p of [...projets].reverse()) {
      const r = await this.pont?.dossier?.ranger(p.nom, p.texte);
      if (r === undefined) break;
      if (!r.ok) return r;
      fichiers.unshift(r);
    }
    return { ok: true, dossier: 'TakoTakt', fichiers };
  }

  /** Exporte un tour en WAV, tel qu'on l'entend (ce qui est coupé n'y est pas) : le morceau, ou un fichier par piste,
   * pris avant le général. « choix » : ce qu'on change de la demande (la feuille Exporter : le déroulé, le format, la
   * fréquence, le chemin). Un export à la fois ; la fin s'annonce. Vrai : il est parti. */
  async exporter(quoi: 'morceau' | 'pistes' = 'morceau', choix: Partial<DemandeExport> = {}): Promise<boolean> {
    if (this.pont === null || !this.magasin.pret || this.exporte) return false;
    this.finirEcoute();
    this.finirEssai();
    this.exporte = true;
    this.enPistes = quoi === 'pistes';
    // La demande ne passe pas par le lot des envois : partie avant lui, le moteur rendrait le projet d'avant.
    this.magasin.presser();
    const r = await this.pont.fichiers.exporter({
      nom: this.titre,
      quoi: this.enPistes ? 1 : 0,
      format: 0,
      frequence: 48_000,
      mesures: 0,
      ...choix,
    });
    if (r.ok) return true;
    this.exporte = false;
    return this.echouer(r);
  }
  /** Demande des fichiers de son (« Load a sample… ») ; null : aucun, et le refus est dit. */
  async demanderDesSons(): Promise<{ readonly sons: readonly SonLu[]; readonly laisses: number } | null> {
    if (this.pont === null) return null;
    const r = await this.pont.fichiers.ouvrirSons();
    if (r.ok) return r;
    this.echouer(r);
    return null;
  }
  /** Où iraient les fichiers d'un export (« changer » : le demande d'abord). null : rien, et le refus est dit. */
  async destination(demande: DemandeDestination): Promise<string | null> {
    if (this.pont === null) return null;
    const r = await this.pont.fichiers.destination(demande);
    if (r.ok) return r.chemin;
    this.echouer(r);
    return null;
  }
  private exportFini(bon: boolean, texte: string): void {
    this.exporte = false;
    const T = CADRE.annonces;
    const nom = texte.slice(texte.lastIndexOf('/') + 1);
    this.annoncer(bon ? (this.enPistes ? T.pistesExportees(nom) : T.exporte(nom)) : T.exportRate(texte), !bon);
  }
}

/** L'app ouverte : entree.ts la branche sur window.atelier. */
export const atelier = new Atelier(magasin);
