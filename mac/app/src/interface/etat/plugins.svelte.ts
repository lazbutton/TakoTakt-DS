// TakoTakt Atelier : les plugins d'effet du Mac (S223). Ce que le moteur en dit (lesquels sont là, lesquels manquent, leurs
// fenêtres, la liste de ceux du Mac), et ce qu'on leur demande : en poser un, ouvrir sa fenêtre, garder son état au
// morceau. Les écrans passent par atelier.plugins, jamais par les messages. Le mode d'emploi : LISEZMOI.md, « Les plugins ».
import type { MsgPluginDit, MsgPlugins } from '../../gen/protocole';
import { EtatsTropLourds, lesPlugins, PLUGIN, pluginDe, valeurDe, type Effet, type Projet } from '../../modele';
import type { MessageDeLInterface, MessageDuMoteur } from '../../pont/api';
import { nouveauGeste } from '../composants/gestes';
import { SIMPLE_PLUGINS } from '../textes/simple-plugins';
import { deplacees, FENETRE, Lectures, place, PRESENCE, type GarderEtat, type Trouve } from './plugins';

/** Ce qu'il faut de l'app ouverte (atelier.svelte.ts). */
export interface Hote {
  /** Le morceau que tient l'historique : à jour avant même que l'écran ne le sache. */
  projet(): Projet;
  /** Le moteur joue-t-il ce morceau ? (Et non une écoute, ou un son qu'on essaie.) */
  leNotre(): boolean;
  envoyer(m: MessageDeLInterface): boolean;
  faire(o: GarderEtat, geste: number | null): void;
  poser(tranche: number, emplacement: number, effet: Effet): void;
  nomDe(tranche: number): string;
  annoncer(texte: string, erreur?: boolean): void;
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

export class Plugins {
  /** Ce que le moteur a dit de chaque emplacement ; rien : il n'en a encore rien dit. */
  private dits = $state.raw<Readonly<Record<string, MsgPluginDit>>>({});
  private fenetres = $state.raw<Readonly<Record<string, true>>>({});
  /** Ceux du Mac, tels que le moteur les a trouvés ; null : on ne les a pas demandés. */
  liste = $state.raw<MsgPlugins | null>(null);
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
  /** Ceux de ce morceau qu'on n'entend pas, et pourquoi : ce qu'un export n'aura pas. */
  muets(p: Projet): { nom: string; etat: Exclude<Etat, 'la'> }[] {
    return lesPlugins(p).flatMap(({ tranche, rang, plugin }) => {
      if (valeurDe(p, { tranche, rang, id: 'emplacement.actif' }) === 0) return [];
      const etat = this.etat(tranche, rang, plugin.id);
      return etat === 'la' ? [] : [{ nom: plugin.nom || SIMPLE_PLUGINS.sansNom, etat }];
    });
  }

  // Faire

  /** Demande la liste ; « refaire » : tout regarder à nouveau, et rendre sa chance à ce qui avait été écarté. */
  chercher(refaire = false): void {
    this.h.envoyer({ type: 'plugins_lire', refaire: refaire ? 1 : 0 });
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
  /** Ouvre sa fenêtre, ou la remet devant. */
  ouvrir(tranche: number, emplacement: number): void {
    this.h.envoyer({ type: 'plugin_ouvrir', tranche, emplacement, piste: this.h.nomDe(tranche) });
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
      default:
        break;
    }
  };

  private dit(m: MsgPluginDit): void {
    const cle = place(m.tranche, m.emplacement);
    const avant = this.dits[cle];
    this.dits = { ...this.dits, [cle]: m };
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
    } else if (m.type === 'effet_deplacer') {
      this.dits = deplacees(this.dits, m.tranche, m.de, m.vers);
      this.fenetres = deplacees(this.fenetres, m.tranche, m.de, m.vers);
    } else if (m.type === 'projet_debut') {
      // Elles se ferment avec le morceau d'avant ; celles du nouveau n'existent pas encore.
      this.dits = {};
      this.fenetres = {};
    }
  };

  /** Un autre moteur prend la place : il redira tout. */
  moteurNeuf(): void {
    this.lectures.oublier();
    this.dits = {};
    this.fenetres = {};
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
