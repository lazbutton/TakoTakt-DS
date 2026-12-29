// TakoTakt Atelier : les plugins d'effet du Mac (S223). Ce que le moteur en dit (lesquels sont là, lesquels manquent, leurs
// fenêtres, la liste de ceux du Mac), et ce qu'on leur demande : en poser un, ouvrir sa fenêtre, garder son état au
// morceau. Les écrans passent par atelier.plugins, jamais par les messages. Le mode d'emploi : LISEZMOI.md, « Les plugins ».
import type { MsgPluginDit, MsgPluginPlaces, MsgPlugins, MsgPluginTourne, MsgPluginValeur } from '../../gen/protocole';
import { REGLAGES } from '../../gen/registre';
import {
  effetDe,
  EtatsTropLourds,
  idDeLaPlace,
  lesPlugins,
  placeDuReglage,
  PLUGIN,
  pluginDe,
  SYNTHE,
  valeurDe,
  type Effet,
  type Operation,
  type Projet,
} from '../../modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';
import { nouveauGeste } from '../composants/gestes';
import { SIMPLE_PLUGINS } from '../textes/simple-plugins';
import {
  Attentes,
  AUCUNE_PLACE,
  avecLeMorceau,
  boutonTouche,
  placeLibre,
  placesMontrees,
  type BoutonTouche,
  type GarderBouton,
  type ListeDeBoutons,
  type PlaceMontree,
} from './boutons';
import { deplacees, FENETRE, Lectures, place, PRESENCE, type GarderEtat, type Trouve } from './plugins';

/** Ce qu'il faut de l'app ouverte (atelier.svelte.ts). */
export interface Hote {
  /** Le morceau que tient l'historique : à jour avant même que l'écran ne le sache. */
  projet(): Projet;
  /** Le moteur joue-t-il ce morceau ? (Et non une écoute, ou un son qu'on essaie.) */
  leNotre(): boolean;
  envoyer(m: MessageDeLInterface): boolean;
  faire(o: GarderEtat | GarderBouton, geste: number | null): void;
  /** Une opération que l'utilisateur demande : elle s'annule seule, et va au moteur. */
  operer(o: Operation): void;
  poser(tranche: number, emplacement: number, effet: Effet): void;
  nomDe(tranche: number): string;
  annoncer(texte: string, erreur?: boolean): void;
  /** Ce plugin ne joue pas ici, ou y joue de nouveau : un bras imprimé qui le veut passe à ses boucles (S642). */
  manque(id: string, comment: 'absent' | 'ecarte' | null): void;
  /** Ces plugins sont là, ou l'on cherche tout de nouveau : ils se réessaient. */
  reessayer(trouves?: readonly string[]): void;
}

/** Où en est le plugin d'un emplacement, pour l'écran. */
export type Etat = 'la' | 'charge' | 'manque' | 'refuse' | 'ecarte';

const ETATS: Readonly<Record<number, Etat>> = {
  [PRESENCE.manque]: 'manque',
  [PRESENCE.la]: 'la',
  [PRESENCE.refuse]: 'refuse',
  [PRESENCE.ecarte]: 'ecarte',
};

const sans = <T>(par: Readonly<Record<string, T>>, cle: string): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(par).filter(([c]) => c !== cle));

/** Avant d'enregistrer, on n'attend pas plus un plugin qui ne répond pas : le dernier état connu suffit. */
const AVANT_D_ENREGISTRER_MS = 1500;
/** Un morceau qui s'ouvre dit d'un coup tous ceux qui lui manquent. */
const RASSEMBLER_MS = 400;

/** Une valeur d'un bouton, écrite par le plugin. */
export interface EnClair {
  readonly valeur: number;
  readonly texte: string;
}

type GarderTenu = Extract<Operation, { op: 'tenir_bouton' }>['bouton'];
/** La place de chaque réglage plugin.bouton1 à plugin.bouton8, par le code qui voyage. */
const PLACES_PAR_CODE = new Map<number, number>(
  REGLAGES.flatMap((r) => {
    const ou = placeDuReglage(r.id);
    return ou === null ? [] : [[r.code, ou] as const];
  }),
);

export class Plugins {
  /** Ce que le moteur a dit de chaque emplacement ; rien : il n'en a encore rien dit. */
  private dits = $state.raw<Readonly<Record<string, MsgPluginDit>>>({});
  private fenetres = $state.raw<Readonly<Record<string, true>>>({});
  // Leurs boutons (S640), par emplacement.
  private dites = $state.raw<Readonly<Record<string, MsgPluginPlaces>>>({});
  private listes = $state.raw<Readonly<Record<string, ListeDeBoutons>>>({});
  private touches = $state.raw<Readonly<Record<string, BoutonTouche>>>({});
  private clairs = $state.raw<Readonly<Record<string, Readonly<Record<number, EnClair>>>>>({});
  private readonly attentes = new Attentes();
  /** Ceux du Mac, tels que le moteur les a trouvés ; null : on ne les a pas demandés. */
  liste = $state.raw<MsgPlugins | null>(null);
  /** Les synthés parmi eux (S641) : ils jouent une piste, à la place de ses voix, et ne vont pas dans un emplacement. */
  synthes = $state.raw<readonly Trouve[]>([]);
  readonly cherche = $derived(this.liste?.cherche === 1);

  private readonly lectures: Lectures;
  /** Celui qu'on vient de poser : sa fenêtre s'ouvre dès qu'il est là. */
  private aOuvrir: { cle: string; id: string } | null = null;
  /** Ceux dont on a déjà dit qu'ils manquent, dans ce morceau. */
  private annonces: string[] = [];
  private aDire: string[] = [];
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** Ceux dont l'état ne tient plus dans le morceau, dit une fois. */
  private lourds: string[] = [];

  constructor(private readonly h: Hote) {
    this.lectures = new Lectures({
      envoyer: (m) => h.envoyer(m),
      projet: () => (h.leNotre() ? h.projet() : null),
      garder: (o, geste) => this.garder(o, geste),
      geste: nouveauGeste,
      maintenant: () => performance.now(),
    });
  }

  // Lire

  /** Où en est le plugin de cet emplacement. « id » : celui que le morceau y a. */
  etat(tranche: number, rang: number, id: string): Etat {
    const d = this.dits[place(tranche, rang)];
    return d?.id === id ? (ETATS[d.presence] ?? 'charge') : 'charge';
  }
  /** Pourquoi il ne joue pas, tel que le moteur le dit ; vide : il joue, ou il manque. */
  pourquoi(tranche: number, rang: number, id: string): string {
    const d = this.dits[place(tranche, rang)];
    return d?.id === id ? d.pourquoi : '';
  }
  ouverte(tranche: number, rang: number): boolean {
    return this.fenetres[place(tranche, rang)] === true;
  }
  /** Le nom qu'on montre d'un effet « plugin » ; undefined : c'est un autre effet. */
  nomDe(tranche: number, rang: number, e: Effet): string | undefined {
    if (e.plugin === undefined) return undefined;
    const nom = e.plugin.nom || SIMPLE_PLUGINS.sansNom;
    return this.etat(tranche, rang, e.plugin.id) === 'manque' ? SIMPLE_PLUGINS.manque(nom) : nom;
  }
  /** Ceux de ce morceau, ou de cette piste seule, qu'on n'entend pas, et pourquoi : ce qu'un export n'aura pas. */
  muets(p: Projet, seule?: number): { nom: string; tranche: number; etat: Exclude<Etat, 'la'> }[] {
    return lesPlugins(p).flatMap(({ tranche, rang, plugin }) => {
      if (seule !== undefined && tranche !== seule) return [];
      if (valeurDe(p, { tranche, rang, id: 'emplacement.actif' }) === 0) return [];
      const etat = this.etat(tranche, rang, plugin.id);
      return etat === 'la' ? [] : [{ nom: plugin.nom || SIMPLE_PLUGINS.sansNom, tranche, etat }];
    });
  }

  /** Ce que tiennent les huit places de cet effet, dans leur ordre ; null : libre. Vide : ce n'est pas un plugin. */
  places(tranche: number, rang: number, e: Effet | null | undefined): readonly (PlaceMontree | null)[] {
    return e?.plugin === undefined ? [] : placesMontrees(e, this.dites[place(tranche, rang)]);
  }
  /** Ses boutons, tels qu'ils sont arrivés jusqu'ici (lireLesBoutons les demande) ; undefined : on ne les a pas demandés. */
  boutons(tranche: number, rang: number): ListeDeBoutons | undefined {
    return this.listes[place(tranche, rang)];
  }
  /** Le dernier qu'on a touché dans sa fenêtre ; undefined : aucun. */
  touche(tranche: number, rang: number): BoutonTouche | undefined {
    return this.touches[place(tranche, rang)];
  }
  /** La dernière valeur de ce bouton que le plugin a écrite (ecrire la demande) ; undefined : aucune. */
  enClair(tranche: number, rang: number, bouton: number): EnClair | undefined {
    return this.clairs[place(tranche, rang)]?.[bouton];
  }

  // Faire

  /** Demande la liste ; « refaire » : tout regarder à nouveau, et rendre sa chance à ce qui avait été écarté. */
  chercher(refaire = false): void {
    this.h.envoyer({ type: 'plugins_lire', refaire: refaire ? 1 : 0 });
    if (refaire) this.h.reessayer();
  }
  /** Pose ce plugin tel qu'il est neuf ; sa fenêtre s'ouvrira d'elle-même : c'est là qu'il se règle. */
  poser(tranche: number, emplacement: number, t: Trouve): void {
    this.aOuvrir = { cle: place(tranche, emplacement), id: t.id };
    this.h.poser(tranche, emplacement, {
      sorte: PLUGIN,
      reglages: {},
      plugin: { id: t.id, nom: t.nom, editeur: t.editeur, etat: '' },
    });
  }
  /** Ce synthé joue la piste à la place de ses voix (« tranche » : celle d'un instrument), et sa fenêtre s'ouvrira ; null : les voix
   * reviennent. Tout ce qui se dit d'un emplacement vaut pour lui, au rang SYNTHE. */
  poserUnSynthe(tranche: number, t: Trouve | null): void {
    if (t !== null) this.poser(tranche, SYNTHE, t);
    else this.h.operer({ op: 'poser_effet', tranche, emplacement: SYNTHE, effet: null });
  }
  /** Ouvre sa fenêtre, ou la remet devant. */
  ouvrir(tranche: number, emplacement: number): void {
    this.h.envoyer({ type: 'plugin_ouvrir', tranche, emplacement, piste: this.h.nomDe(tranche) });
  }

  /** Demande tous ses boutons, du début : ils arrivent par morceaux dans « boutons ». */
  lireLesBoutons(tranche: number, emplacement: number): void {
    this.h.envoyer({ type: 'plugin_boutons_lire', tranche, emplacement });
  }
  /** Demande comment il écrit cette valeur ; elle arrive dans « enClair ». Plusieurs à la suite : la dernière compte. */
  ecrire(tranche: number, emplacement: number, bouton: number, valeur: number): void {
    this.h.envoyer({
      type: 'plugin_valeur_lire',
      tranche,
      emplacement,
      bouton,
      valeur: Math.min(1, Math.max(0, valeur)),
    });
  }
  /**
   * Cette place tient ce bouton, tel qu'il est réglé en ce moment ; sans place dite, la première libre. Faux : le plugin ne
   * répond pas, ou n'a pas ce bouton, ou les huit sont prises, ou une autre place le tient déjà.
   */
  async tenir(tranche: number, rang: number, bouton: { bouton: number; nom: string }, ou?: number): Promise<boolean> {
    const id = pluginDe(this.h.projet(), tranche, rang)?.id;
    if (id === undefined || !this.h.leNotre()) return false;
    const valeur = await this.valeurDuPlugin(tranche, rang, bouton.bouton);
    // Entre-temps, un autre effet a pu venir là.
    const e = effetDe(this.h.projet(), tranche, rang);
    if (valeur === null || e?.plugin?.id !== id || !this.h.leNotre()) return false;
    const libre = ou ?? placeLibre(e);
    if (libre === null || e.plugin.boutons?.some((b) => b?.bouton === bouton.bouton)) return false;
    this.placer(tranche, rang, libre, { bouton: bouton.bouton, nom: bouton.nom }, valeur);
    return true;
  }
  /** Cette place ne tient plus rien. Son bouton reste où il est, dans l'état du plugin. */
  lacher(tranche: number, rang: number, ou: number): void {
    if (pluginDe(this.h.projet(), tranche, rang)?.boutons?.[ou]) this.placer(tranche, rang, ou, null, 0);
  }
  private placer(tranche: number, emplacement: number, ou: number, bouton: GarderTenu, valeur: number): void {
    const avant = pluginDe(this.h.projet(), tranche, emplacement)?.boutons?.[ou] ?? null;
    this.h.operer({ op: 'tenir_bouton', tranche, emplacement, place: ou, bouton, valeur });
    // Ce que valait celui d'avant n'était qu'au réglage de sa place : l'état du morceau doit le reprendre.
    if (avant !== null) this.lectures.lire(tranche, emplacement, 'garde');
  }
  /** Donne au plugin un état tout fait (un fichier .vstpreset) : ses places prennent les valeurs qu'il dit, et tout revient au
   * morceau comme si on l'avait tourné. */
  charger(tranche: number, emplacement: number, etat: Uint8Array): void {
    this.h.envoyer({ type: 'plugin_etat_charger', tranche, emplacement, etat });
  }

  /** Ce que vaut ce bouton en ce moment, sans ce qui le mène ; null : il ne répond pas. */
  private valeurDuPlugin(tranche: number, emplacement: number, bouton: number): Promise<number | null> {
    return this.attentes.valeur(`${place(tranche, emplacement)} ${bouton}`, () =>
      this.h.envoyer({ type: 'plugin_valeur_lire', tranche, emplacement, bouton, valeur: -1 }),
    );
  }

  /** Relit les états avant d'écrire le morceau : tous les plugins ne disent pas qu'on les a tournés. null : rien à relire. */
  relire(): Promise<void> | null {
    if (!this.h.leNotre()) return null;
    for (const { tranche, rang, plugin } of lesPlugins(this.h.projet()))
      if (this.etat(tranche, rang, plugin.id) === 'la') this.lectures.lire(tranche, rang, 'garde');
    return this.lectures.enCours ? this.lectures.finies(AVANT_D_ENREGISTRER_MS) : null;
  }

  private garder(o: GarderEtat, geste: number | null): void {
    try {
      this.h.faire(o, geste);
    } catch (e) {
      if (!(e instanceof EtatsTropLourds)) throw e;
      const cle = `${place(o.tranche, o.emplacement)} ${o.id}`;
      if (this.lourds.includes(cle)) return;
      this.lourds.push(cle);
      const nom = pluginDe(this.h.projet(), o.tranche, o.emplacement)?.nom ?? '';
      this.h.annoncer(SIMPLE_PLUGINS.annonces.tropLourd(nom || SIMPLE_PLUGINS.sansNom), true);
    }
  }

  // Suivre le moteur

  readonly prendre = (m: MessageDuMoteur): void => {
    switch (m.type) {
      case 'plugins':
        this.liste = m;
        this.h.reessayer(m.trouves.map((t) => t.id));
        break;
      case 'plugins_synthes':
        this.synthes = m.trouves;
        this.h.reessayer(m.trouves.map((t) => t.id));
        break;
      case 'plugin_dit':
        this.dit(m);
        break;
      case 'plugin_etat_dit':
        this.lectures.recevoir(m);
        break;
      case 'plugin_change':
        this.lectures.aChange(m.tranche, m.emplacement);
        break;
      case 'plugin_fenetre':
        this.fenetre(m.tranche, m.emplacement, m.etat, m.pourquoi);
        break;
      case 'plugin_places':
        this.dites = { ...this.dites, [place(m.tranche, m.emplacement)]: m };
        break;
      case 'plugin_boutons': {
        const cle = place(m.tranche, m.emplacement);
        const liste = avecLeMorceau(this.listes[cle], m);
        if (liste !== undefined) this.listes = { ...this.listes, [cle]: liste };
        break;
      }
      case 'plugin_valeur':
        this.valeurDite(m);
        break;
      case 'plugin_tourne':
        this.tourne(m);
        break;
      default:
        break;
    }
  };

  private noterEnClair(cle: string, bouton: number, e: EnClair): void {
    this.clairs = { ...this.clairs, [cle]: { ...this.clairs[cle], [bouton]: e } };
  }

  private valeurDite(m: MsgPluginValeur): void {
    const cle = place(m.tranche, m.emplacement);
    this.noterEnClair(cle, m.bouton, { valeur: m.valeur, texte: m.texte });
    this.attentes.dite(`${cle} ${m.bouton}`, m.valeur);
    // On vérifiait une place : ce qu'on vient d'en apprendre vaut si l'on n'y a pas retouché depuis.
    const ou = pluginDe(this.h.projet(), m.tranche, m.emplacement)?.boutons?.findIndex((b) => b?.bouton === m.bouton);
    if (ou !== undefined && ou >= 0 && this.attentes.verifiee(`${cle} ${ou}`))
      this.garderBouton(m.tranche, m.emplacement, m.id, ou, m.bouton, m.valeur);
  }

  /** On tourne un bouton dans sa fenêtre, ou il en a changé de lui-même : la place qui le tient l'a déjà suivi dans le moteur. */
  private tourne(m: MsgPluginTourne): void {
    const cle = place(m.tranche, m.emplacement);
    if (m.geste === 1) this.touches = { ...this.touches, [cle]: boutonTouche(m) };
    this.noterEnClair(cle, m.bouton, { valeur: m.valeur, texte: m.texte });
    if (m.place === AUCUNE_PLACE) return;
    if (this.attentes.enRoute(`${cle} ${m.place}`)) {
      const { tranche, emplacement, bouton } = m;
      this.h.envoyer({ type: 'plugin_valeur_lire', tranche, emplacement, bouton, valeur: -1 });
      return;
    }
    this.garderBouton(m.tranche, m.emplacement, m.id, m.place, m.bouton, m.valeur);
  }

  private garderBouton(
    tranche: number,
    emplacement: number,
    id: string,
    ou: number,
    bouton: number,
    valeur: number,
  ): void {
    if (!this.h.leNotre()) return;
    const p = this.h.projet();
    const plugin = pluginDe(p, tranche, emplacement);
    if (plugin?.id !== id || plugin.boutons?.[ou]?.bouton !== bouton) return;
    if (valeurDe(p, { tranche, rang: emplacement, id: idDeLaPlace(ou) }) === valeur) return;
    const geste = this.lectures.geste(tranche, emplacement);
    this.h.faire({ op: 'garder_bouton', tranche, emplacement, id, place: ou, bouton, valeur }, geste);
  }

  private dit(m: MsgPluginDit): void {
    const cle = place(m.tranche, m.emplacement);
    const avant = this.dits[cle];
    this.dits = { ...this.dits, [cle]: m };
    if (m.presence === PRESENCE.la) this.h.manque(m.id, null);
    if (!this.h.leNotre()) return;
    const plugin = pluginDe(this.h.projet(), m.tranche, m.emplacement);
    if (plugin?.id !== m.id || (avant?.id === m.id && avant.presence === m.presence)) return;
    const nom = plugin.nom || m.nom || SIMPLE_PLUGINS.sansNom;
    if (m.presence === PRESENCE.la) {
      // Son état tel qu'il arrive : l'annulation du premier geste y revient.
      if (plugin.etat === '') this.lectures.lire(m.tranche, m.emplacement, 'garde');
      if (this.aOuvrir?.cle === cle && this.aOuvrir.id === m.id) this.ouvrir(m.tranche, m.emplacement);
    } else if (m.presence === PRESENCE.manque) this.annoncerQuIlManque(m.id, nom);
    else if (m.presence !== PRESENCE.attend) this.h.annoncer(SIMPLE_PLUGINS.annonces.arrete(nom, m.pourquoi), true);
    if (m.presence !== PRESENCE.attend && this.aOuvrir?.cle === cle) this.aOuvrir = null;
    if (m.presence === PRESENCE.manque) this.h.manque(m.id, 'absent');
    else if (m.presence !== PRESENCE.attend && m.presence !== PRESENCE.la) this.h.manque(m.id, 'ecarte');
  }

  private annoncerQuIlManque(id: string, nom: string): void {
    if (this.annonces.includes(id)) return;
    this.annonces.push(id);
    this.aDire.push(nom);
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => {
      const noms = this.aDire.splice(0);
      if (noms.length > 0) this.h.annoncer(SIMPLE_PLUGINS.annonces.manquent(noms));
    }, RASSEMBLER_MS);
  }

  private fenetre(tranche: number, rang: number, etat: number, pourquoi: string): void {
    const cle = place(tranche, rang);
    const avant = this.fenetres[cle] === true;
    this.fenetres = etat === FENETRE.ouverte ? { ...this.fenetres, [cle]: true } : sans(this.fenetres, cle);
    if (pourquoi !== '') this.h.annoncer(SIMPLE_PLUGINS.annonces.fenetre(pourquoi), true);
    // Tous les plugins ne disent pas qu'on les a tournés : ce qu'il vaut quand sa fenêtre s'ouvre, puis quand elle se ferme.
    if (etat === FENETRE.ouverte && !avant) this.lectures.lire(tranche, rang, 'garde');
    else if (etat === FENETRE.fermee && avant) this.lectures.aChange(tranche, rang);
  }

  /** Ce qui part au moteur (Magasin.suivreEnvois) : lui-même ne redit pas ce qu'un effet déplacé emmène. */
  readonly envoye = (m: MessageDeLInterface): void => {
    this.lectures.envoye(m);
    if (m.type === 'effet') {
      const cle = place(m.tranche, m.emplacement);
      this.dits = sans(this.dits, cle);
      this.fenetres = sans(this.fenetres, cle);
      this.dites = sans(this.dites, cle);
      this.listes = sans(this.listes, cle);
      this.touches = sans(this.touches, cle);
      this.clairs = sans(this.clairs, cle);
    } else if (m.type === 'effet_deplacer') {
      const suivre = <T>(par: Readonly<Record<string, T>>) => deplacees(par, m.tranche, m.de, m.vers);
      this.dits = suivre(this.dits);
      this.fenetres = suivre(this.fenetres);
      this.dites = suivre(this.dites);
      this.touches = suivre(this.touches);
      this.clairs = suivre(this.clairs);
      // Une liste encore en route arrivera sous son nouveau rang : elle se redemande.
      this.listes = Object.fromEntries(Object.entries(suivre(this.listes)).filter(([, l]) => l.entiere));
    } else if (m.type === 'plugin_etat' || m.type === 'plugin_tenir') {
      for (let k = 0; k < 8; k++) this.noterReglee(m.tranche, m.emplacement, k);
    } else if (m.type === 'reglage') this.reglageParti(m.tranche, m.rang, m.id);
    else if (m.type === 'reglages') for (const v of m.valeurs) this.reglageParti(m.tranche, v.rang, v.id);
    else if (m.type === 'projet_debut') {
      // Elles se ferment avec le morceau d'avant ; celles du nouveau n'existent pas encore.
      this.dits = {};
      this.fenetres = {};
      this.oublierLesBoutons();
    }
  };

  private noterReglee(tranche: number, rang: number, ou: number): void {
    this.attentes.reglee(`${place(tranche, rang)} ${ou}`);
  }
  private reglageParti(tranche: number, rang: number, code: number): void {
    const ou = PLACES_PAR_CODE.get(code);
    if (ou !== undefined) this.noterReglee(tranche, rang, ou);
  }
  private oublierLesBoutons(): void {
    this.dites = {};
    this.listes = {};
    this.touches = {};
    this.clairs = {};
    this.attentes.oublier();
  }

  /** Un autre moteur prend la place : il redira tout. */
  moteurNeuf(): void {
    this.lectures.oublier();
    this.dits = {};
    this.fenetres = {};
    this.oublierLesBoutons();
    this.liste = null;
    this.aOuvrir = null;
  }
  /** Un autre morceau s'ouvre. */
  autreMorceau(): void {
    this.annonces = [];
    this.lourds = [];
    this.aDire = [];
    this.aOuvrir = null;
  }
}
