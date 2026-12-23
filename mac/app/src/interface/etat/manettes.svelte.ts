// Les contrôleurs, branchés à l'app : l'APC mini mk2 écrit, le MiniLab 3 joue. Ce qu'ils font est décidé ailleurs, sans
// écran ni moteur (modele/manettes/) ; ici, on reconnaît un appareil à son port, on dit au moteur ce qui est une
// surface, on passe ce qui arrive aux rôles, on fait leurs actions dans l'app, et on renvoie les lumières.
//
//   manettes.presents.apc            branché ? son nom, ses ports ; null : absent
//   manettes.utiliser('apc', false)  ne plus s'en servir (les Réglages)
//   manettes.regler({ lies: false }) les réglages des rôles, gardés à l'app
//   manettes.etat, .montrees         ce qu'il tient, ce qu'il montre : de quoi dessiner l'appareil
//   manettes.derniers.apc            le dernier message reçu
//
// Rien n'agit tant que l'ancienne interface est montrée : un contrôleur n'y est qu'un clavier (etat/claviers.svelte.ts).
import { untrack } from 'svelte';

import type { MsgMidiPorts, MsgSurfaceMidi } from '../../gen/protocole';
import { NOMBRES, TRANCHES } from '../../gen/registre';
import { BATTERIE, type Operation } from '../../modele';
import {
  ADIEU,
  brancher,
  clavier,
  commandeDe,
  debrancher,
  depuisOctets,
  ecartDesLumieres,
  EFFETS_DOSES,
  ETAT_NEUF,
  futDeColonne,
  lumieres,
  pisteDeColonne,
  pisteDuMinilab,
  reconnaitre,
  recevoir,
  suivre,
  type Action,
  type Commande,
  type Etat,
  type Evenement,
  type Grille,
  type Image,
  type Lumieres,
  type Message,
  type NomAppareil,
  type Octets,
  type PasVise,
  type Reglages,
  type Suite,
} from '../../modele/manettes';
import type { MessageDuMoteur } from '../../pont/api';
import { HORLOGE, type Horloge } from '../../pont/regroupeur';
import { composer } from '../lieux/composer/composer.svelte';
import { GrilleDePiste } from '../lieux/composer/grille';
import { COLONNES } from '../lieux/jouer/colonnes';
import { estIsolee, isoler } from '../lieux/jouer/gestes';
import { CLAVIERS } from '../textes/claviers';
import { MANETTES } from '../textes/manettes';
import { atelier } from './atelier.svelte';
import { capturer } from './capture';
import { lieux, type Manettes as Montrees } from './lieux.svelte';
import { live } from './live.svelte';
import { ranger, relire, type Choix, type Rangement } from './manettes/choix';
import { dUnSeulGeste, Gestes } from './manettes/gestes';
import { mesureDeLaPage, moitieDe, pageDe } from './manettes/pages';
import { poser, prendreLaNote, rangeeDuHaut, retirer } from './manettes/pas';
import {
  APPAREILS,
  AUCUN,
  memeAppareil,
  presentsDans,
  reconnues,
  roleDeLEntree,
  type Presents,
} from './manettes/ports';
import { SonsDACote } from './manettes/sons.svelte';
import { nomDuSon } from './vues';

/** Trente fois par seconde au plus : un appareil n'en montre pas davantage. */
const ENTRE_DEUX_LUMIERES = 1000 / 30;
/**
 * Le relâché d'un pad qui tient un pas attend ce temps-là (ms), quand un clavier est là pour lui donner une note : la
 * note jouée juste avant passe par la carte (un bloc), la ronde du moteur (33 ms) et le lot de l'app (17 ms), le pad non.
 * Traité tout de suite, il retirerait le pas au lieu de lui laisser la note.
 */
export const RETARD_DU_PAD = 70;
/** Ce que dure la note d'un pas qu'on pose à l'arrêt, comme dans Composer (ms). */
const APERCU = 220;
/** D'où peut partir la grille de la Mélodie, en échelons de la gamme : ses huit notes existent (Composer). */
const LA_MELODIE_PART_DE = [7, 66] as const;
/** Ce que dure la lueur d'un fût frappé d'un pad (ms) : un fût se frappe, il ne se relâche pas. */
const ECLAIR = 120;
const MELODIE = 3;

const PISTES = Array.from({ length: NOMBRES.pistes }, (_, t) => t);
const bout = (l: readonly Octets[]): Uint8Array => Uint8Array.from(l.flat());

/** Le dernier message d'un appareil : ses octets, et le bouton que c'est ; null : aucun que l'app connaisse. */
export interface Dernier {
  readonly octets: readonly number[];
  readonly commande: Commande | null;
}
type ParAppareil<T> = Readonly<Record<NomAppareil, T>>;

export class Manettes {
  /** Les contrôleurs branchés, qu'on s'en serve ou non. */
  presents = $state.raw<Presents>(AUCUN);
  /** Ce que les rôles retiennent : ce qui est tenu, Shift, la vue de l'APC. etat.apc.branche : branché, et on s'en
   * sert. */
  etat = $state.raw<Etat>(ETAT_NEUF);
  /** Les lumières que chaque appareil montre en ce moment. */
  montrees = $state.raw<Lumieres>({ apc: [], minilab: [] });
  derniers = $state.raw<ParAppareil<Dernier | null>>({ apc: null, minilab: null });
  private choix = $state.raw<Choix>(relire(null));

  /** Le fût choisi, quand la colonne choisie est Kick, Caisse ou Charley : l'écran, lui, ne choisit que des pistes. */
  private fut = $state<number | null>(null);
  /** La page demandée par l'APC ; elle vaut tant que l'écran regarde sa mesure. */
  private page = $state(0);

  private ports: MsgMidiPorts | null = null;
  /** Ce que le moteur sait déjà de chaque entrée. */
  private dites: Record<string, string> = {};
  /** Ce qui a été envoyé à chaque appareil ; undefined : rien de sûr, tout repart. */
  private envoyees: Record<NomAppareil, Lumieres[NomAppareil] | undefined> = { apc: undefined, minilab: undefined };
  private pisteDite = -1;
  private lumierePrevue = false;
  private derniereLumiere = -Infinity;
  /** Les pads levés dont on attend encore la note. */
  private leves: Record<string, { readonly ev: Message }> = {};
  private sonnent: { readonly notes: readonly number[]; readonly fut: number | null } | null = null;
  private readonly gestes = new Gestes();
  private readonly sons = new SonsDACote();
  private readonly gardees = PISTES.map(() => ({
    de: [] as readonly unknown[],
    grille: { rangees: 0, notes: [] } as Grille,
  }));

  constructor(
    private readonly rangement: Rangement | null = typeof localStorage === 'undefined' ? null : localStorage,
    private readonly horloge: Horloge = HORLOGE,
  ) {
    this.choix = relire(rangement);
  }

  // --- Les réglages ----------------------------------------------------------------------------------------

  get reglages(): Reglages {
    return this.choix.reglages;
  }
  get reperes(): boolean {
    return this.choix.reperes;
  }
  utilise(a: NomAppareil): boolean {
    return this.choix.utilises[a];
  }
  regler(change: Partial<Reglages>): void {
    this.choisir({ reglages: { ...this.choix.reglages, ...change } });
  }
  montrerLesReperes(oui: boolean): void {
    this.choisir({ reperes: oui });
  }
  /** Se servir de cet appareil, ou non : débranché de l'app, il s'éteint et ne fait plus rien. */
  utiliser(a: NomAppareil, oui: boolean): void {
    this.choisir({ utilises: { ...this.choix.utilises, [a]: oui } });
    this.accorder();
  }
  private choisir(change: Partial<Choix>): void {
    this.choix = { ...this.choix, ...change };
    ranger(this.rangement, this.choix);
    this.direLesRoles();
  }

  // --- Ce que l'app montre ---------------------------------------------------------------------------------

  /** La nouvelle fenêtre est là : les contrôleurs ont leur rôle. */
  private readonly actif = $derived(lieux.interface === 'nouvelle');
  private readonly colonne = $derived(
    atelier.piste === BATTERIE && this.fut !== null ? BATTERIE + 1 + this.fut : atelier.piste,
  );
  private readonly scene = $derived(live.moment.quoi === 'arret' ? null : live.moment.scene);
  private readonly laPage = $derived.by(() => {
    const { colonnes, longueur } = composer.grille;
    return pageDe(this.page, lieux.mesure, colonnes, longueur);
  });
  private readonly grilles = $derived.by((): readonly Grille[] => PISTES.map((t) => this.grilleDe(t)));
  private readonly noms = $derived.by(() => PISTES.map((t) => nomDuSon(atelier.essai ?? atelier.projet, t)));
  private readonly doses = $derived(EFFETS_DOSES.map((e) => live.doses[e]));
  private readonly aGarder = $derived.by(() => this.pisteAGarder() !== null);

  /** Ce que les rôles lisent de l'app. Toujours à jour : la lire après une action voit ce qu'elle a changé. */
  private readonly image = $derived.by((): Image => ({
    projet: atelier.projet,
    lieu: lieux.lieu === 'composer' || lieux.lieu === 'sculpter' ? 'composer' : 'jouer',
    colonne: this.colonne,
    page: this.laPage,
    banque: live.banque,
    grilles: this.grilles,
    sons: this.noms,
    lit: atelier.joue,
    scene: this.scene,
    demandee: atelier.demandee,
    aGarder: this.aGarder,
    doses: this.doses,
  }));

  /** La grille d'une piste, refaite seulement si ses pas, son motif ou la gamme ont changé : une macro qu'on tourne
   * change la piste cent fois par seconde. */
  private grilleDe(t: number): Grille {
    const p = atelier.projet;
    const [piste, garde] = [p.pistes[t], this.gardees[t]];
    if (piste === undefined || garde === undefined) return { rangees: 0, notes: [] };
    const de = [p.morceau, piste.motif, piste.pas, piste.futs, composer.basDe(t)];
    if (de.some((x, k) => x !== garde.de[k])) {
      garde.de = de;
      garde.grille = composer.grilleDe(p, t);
    }
    return garde.grille;
  }

  // --- Brancher --------------------------------------------------------------------------------------------

  /** Relie les contrôleurs à l'app, après atelier.brancher ; rend de quoi les délier. */
  brancher(): () => void {
    const m = atelier.magasin;
    const claviers = atelier.claviers;
    claviers.pisteJouee = () => (this.pisteDite = this.pisteDuClavier());
    const fins = [
      m.auChangement(() => this.moteurNeuf()),
      m.entendre(this.prendre),
      $effect.root(() => {
        $effect(() => {
          void this.actif;
          untrack(() => this.accorder());
        });
        $effect(() => {
          if (atelier.piste !== BATTERIE) this.fut = null;
        });
        $effect(() => {
          if (!this.actif) return;
          // Tout ce dont dépend ce qu'on montre : l'app, les réglages, ce que tient chaque appareil.
          void [this.image, this.choix, this.etat, lieux.mode];
          untrack(() => this.suivreLApp());
        });
      }),
    ];
    return () => {
      for (const f of fins) f();
      claviers.pisteJouee = null;
    };
  }

  /** L'app a changé, à la souris ou d'un contrôleur : ce qu'un appareil détaché garde pour lui doit l'apprendre, et
   * l'écran, le moteur et les lumières doivent le dire. Rien ne bouge si rien n'a changé. */
  suivreLApp(): void {
    this.etat = suivre(this.etat, this.image, this.reglages);
    const { colonnes, longueur } = composer.grille;
    const moitie = moitieDe(this.laPage, lieux.mesure, colonnes, longueur);
    if (composer.moitie !== moitie) composer.moitie = moitie;
    this.direALEcran();
    if (this.pisteDuClavier() !== this.pisteDite) atelier.claviers.direPiste();
    this.allumerBientot();
  }

  /** La barre, le dock et les lieux montrent ce qui est branché. Les repères ne mentent pas : ils se taisent si les pads
   * montrent autre chose que l'écran, ou si le MiniLab tient une autre piste. Le mode complet s'en passe. */
  private direALEcran(): void {
    const { apc, minilab } = this.etat;
    const { padsSuivent, lies } = this.reglages;
    const juste =
      (!apc.branche || padsSuivent) &&
      (!minilab.branche || pisteDuMinilab(this.etat, this.image, this.reglages) === atelier.piste);
    const v: Montrees = {
      apc: apc.branche,
      minilab: minilab.branche,
      bcr: false,
      lies,
      reperes: this.choix.reperes && juste && lieux.mode === 'simple' && (apc.branche || minilab.branche),
    };
    if (JSON.stringify(v) !== JSON.stringify(lieux.manettes)) lieux.manettes = v;
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    switch (m.type) {
      case 'midi_ports':
        this.voirLesPorts(m);
        break;
      case 'surface_midi':
        this.entendre(m);
        break;
      case 'note_jouee':
        // Celles d'un clavier MIDI seulement : un pad de l'APC en vue Notes passe par l'app.
        if (m.midi === 1) this.recevoir({ sorte: 'touche', piste: m.tranche, note: m.note, velocite: m.velocite });
        break;
      default:
        break;
    }
  };

  /** Le moteur est tombé, ou un autre arrive : il ne sait rien, et plus rien n'est tenu. */
  private moteurNeuf(): void {
    for (const a of APPAREILS) this.rendre(a);
    this.ports = null;
    this.presents = AUCUN;
    this.dites = {};
    this.pisteDite = -1;
    // Avant le projet, donc avant midi_lire : aucun pad ne jouera de note en attendant.
    this.direLesRoles();
    if (this.actif) this.direALEcran();
  }

  /** Dit au moteur le rôle de chaque entrée connue, s'il ne le sait pas déjà. */
  private direLesRoles(): void {
    for (const [id, nom] of Object.entries(this.choix.connus)) {
      const l = roleDeLEntree(id, nom, this.actif, this.choix);
      const cle = JSON.stringify(l);
      if (this.dites[id] !== cle && atelier.magasin.envoyer(...l)) this.dites[id] = cle;
    }
  }

  private voirLesPorts(m: MsgMidiPorts): void {
    const premiers = this.ports === null;
    this.ports = m;
    const connus = reconnues(this.choix.connus, m);
    if (connus !== this.choix.connus) this.choisir({ connus });
    const avant = this.presents;
    const deja = APPAREILS.filter((a) => this.etat[a].branche);
    this.accorder(!premiers);
    // Un appareil a pu s'en aller et revenir entre deux nouvelles : éteint, il doit tout rapprendre.
    for (const a of deja) if (this.etat[a].branche && memeAppareil(avant[a], this.presents[a])) this.saluer(a);
  }

  /** Accorde ce dont on se sert à ce qui est branché, à la fenêtre montrée et aux réglages. */
  private accorder(dire = false): void {
    const avant = this.presents;
    const presents = presentsDans(this.ports);
    this.presents = presents;
    this.direLesRoles();
    for (const a of APPAREILS) {
      const change = !memeAppareil(avant[a], presents[a]);
      if (dire && this.actif && change && (avant[a] === null) !== (presents[a] === null))
        atelier.annoncer(MANETTES.annonces[presents[a] === null ? 'parti' : 'arrive'](a));
      const sert = this.actif && this.choix.utilises[a] && presents[a] !== null;
      if (sert && (change || !this.etat[a].branche)) {
        this.rendre(a);
        this.executer(brancher(this.etat, a));
      } else if (!sert && this.etat[a].branche) {
        this.rendre(a);
        this.envoyer(a, bout(ADIEU[a]));
      }
    }
    if (!this.actif && (lieux.manettes.apc || lieux.manettes.minilab)) this.direALEcran();
  }

  /** Cet appareil n'est plus là, au besoin en plein geste : ce qu'il tenait se rend. */
  private rendre(a: NomAppareil): void {
    if (a === 'apc') {
      this.leves = {};
      this.lacherLApercu();
    }
    if (this.etat[a].branche) this.executer(debrancher(this.etat, a));
    this.envoyees[a] = undefined;
    this.montrees = { ...this.montrees, [a]: [] };
    this.derniers = { ...this.derniers, [a]: null };
  }

  /** Redit bonjour sans rien lâcher, et rallume tout. */
  private saluer(a: NomAppareil): void {
    for (const x of brancher(ETAT_NEUF, a).actions) this.faire(x);
    this.allumerBientot();
  }

  // --- Ce qui arrive ---------------------------------------------------------------------------------------

  private entendre(m: MsgSurfaceMidi): void {
    const nom = this.ports?.entrees.find((e) => e.id === m.entree)?.nom;
    const port = nom === undefined ? null : reconnaitre(nom);
    if (port === null || !this.etat[port.appareil].branche) return;
    const ev = depuisOctets(port, m.message, m.heure * 1000);
    const commande = ev !== null && 'canal' in ev ? commandeDe(ev, this.reglages) : null;
    this.derniers = { ...this.derniers, [port.appareil]: { octets: Array.from(m.message), commande } };
    if (ev === null) return;
    if (port.appareil === 'apc' && commande !== null && 'canal' in ev && this.attendre(ev, commande)) return;
    this.recevoir(ev);
  }

  /** Un pad de l'APC qui se lève sur un pas attend la note qu'on vient peut-être de jouer ; vrai : on s'en occupe. */
  private attendre(ev: Message, c: Commande): boolean {
    const cle = `${c.nom} ${c.n}`;
    if (ev.valeur > 0) {
      // Le même pad, ou un bouton qui change ce que montrent les pads : le lever d'avant passe d'abord.
      if (c.nom === 'bas' || c.nom === 'droite') for (const k of Object.keys(this.leves)) this.lever(k);
      else this.lever(cle);
      return false;
    }
    if (!this.etat.minilab.branche || this.etat.apc.tenus[cle]?.quoi !== 'pas') return false;
    const attente = { ev };
    this.leves[cle] = attente;
    this.horloge.plusTard(RETARD_DU_PAD, () => {
      if (this.leves[cle] === attente) this.lever(cle);
    });
    return true;
  }
  private lever(cle: string): void {
    const { [cle]: attente, ...autres } = this.leves;
    if (attente === undefined) return;
    this.leves = autres;
    this.recevoir(attente.ev);
  }

  private recevoir(ev: Evenement): void {
    if (!this.actif) return;
    const avant = this.etat;
    this.executer(recevoir(avant, this.image, this.reglages, ev));
    this.montrerLePasTenu(avant);
    if (this.etat.minilab.programme === 'arturia' && avant.minilab.programme !== 'arturia')
      atelier.annoncer(MANETTES.annonces.programme);
  }

  private executer(s: Suite): void {
    this.etat = s.etat;
    for (const a of dUnSeulGeste(s.actions)) this.faire(a);
    // Le message suivant du même lot doit voir ce que celui-ci a changé.
    if (this.actif) this.suivreLApp();
  }

  /** Le pas qu'on vient de prendre d'un pad se voit dans la grille et dans le panneau, comme pris à la souris. */
  private montrerLePasTenu(avant: Etat): void {
    if (lieux.lieu !== 'composer' || lieux.accord !== null) return;
    for (const [cle, t] of Object.entries(this.etat.apc.tenus)) {
      if (t.quoi !== 'pas' || t.piste !== atelier.piste || avant.apc.tenus[cle] === t) continue;
      const deja = avant.apc.tenus[cle];
      // « servi » change l'objet, pas le pas.
      if (deja?.quoi === 'pas' && deja.geste === t.geste) continue;
      composer.tenir(t.pas, rangeeDuHaut(composer.grille, t.rangee));
    }
  }

  // --- Faire ce que demandent les rôles --------------------------------------------------------------------

  private faire(a: Action): void {
    // Pendant qu'on écoute un projet de la carte, le nôtre ne s'entend pas : on n'y écrit rien sans le savoir.
    const ecrit = 'geste' in a || a.faire === 'garder' || a.faire === 'garder_son' || a.faire === 'isoler_fut';
    if (ecrit && atelier.ecoute !== null) return;
    switch (a.faire) {
      case 'regler': {
        // Quitter l'écoute d'un seul fût rend les autres : le réglage seul les laisserait coupés.
        const laBatterie = a.adresse.id === 'tranche.solo' && a.adresse.tranche === BATTERIE;
        const colonne = COLONNES[BATTERIE];
        if (laBatterie && colonne !== undefined && COLONNES.slice(5).some(estIsolee)) isoler(colonne);
        else atelier.regler(a.adresse, a.valeur, this.numero(a.geste));
        return;
      }
      case 'poser':
        this.ecrire(a, (g) => poser(g, a), a.geste);
        this.donnerLaNote(a);
        return;
      case 'retirer':
        this.ecrire(a, (g) => retirer(g, a), a.geste);
        return;
      case 'poser_note':
        this.ecrire(a, (g) => prendreLaNote(g, a, a.note, a.velocite), a.geste);
        return;
      case 'verrouiller': {
        const { piste: tranche, pas, cible, valeur } = a;
        atelier.faire({ op: 'verrouiller', tranche, pas, cible, valeur }, this.numero(a.geste));
        return;
      }
      case 'choisir':
        lieux.choisirPiste(pisteDeColonne(a.colonne));
        this.fut = futDeColonne(a.colonne);
        return;
      case 'aller':
        lieux.aller(a.lieu);
        return;
      case 'page':
        this.page = a.page;
        lieux.regarder(mesureDeLaPage(a.page, composer.grille.colonnes));
        return;
      case 'banque':
        live.banque = a.banque;
        return;
      case 'octave':
        composer.changerOctave(a.sens, a.piste);
        return;
      case 'lancer':
        atelier.lancerScene(a.scene);
        return;
      case 'lire':
        if (!atelier.joue) atelier.basculerLecture();
        return;
      case 'arreter':
        atelier.arreter();
        return;
      case 'garder':
        this.garder();
        return;
      case 'isoler_fut': {
        const c = COLONNES[BATTERIE + 1 + a.fut];
        if (c !== undefined) isoler(c);
        return;
      }
      case 'note':
        if (a.velocite > 0) atelier.jeu.jouer(a.piste, a.note, a.velocite);
        else atelier.jeu.relacher(a.note);
        return;
      case 'fut':
        atelier.jeu.frapper(a.fut, a.velocite);
        this.horloge.plusTard(ECLAIR, () => atelier.jeu.lever(a.fut));
        return;
      case 'tenir':
      case 'doser':
        live.doser(a.effet, a.dose);
        return;
      case 'son':
        void this.sons.tourner(a.piste, a.sens);
        return;
      case 'garder_son':
        void this.sons.garder(a.piste);
        return;
      case 'envoyer':
        this.envoyer(a.appareil, Uint8Array.from(a.octets));
        return;
      case 'rallumer':
        this.envoyees[a.appareil] = undefined;
    }
  }

  private numero(geste: number): number {
    const tenu = Object.values(this.etat.apc.tenus).some((t) => t.quoi === 'pas' && t.geste === geste);
    return this.gestes.numero(geste, tenu, this.horloge.maintenant());
  }

  /** Change les pas d'une piste. Dès qu'on écrit, les huit notes que montre la Mélodie ne bougent plus : la prochaine ne
   * déplacera pas les rangées sous les doigts (Composer fait de même ; c'est la même valeur gardée). */
  private ecrire(v: PasVise, f: (g: GrilleDePiste) => Operation | null, geste: number): void {
    const g = new GrilleDePiste(atelier.projet, v.piste, composer.basDe(v.piste));
    const o = f(g);
    if (o === null) return;
    const [min, max] = LA_MELODIE_PART_DE;
    if (g.genre === 'melodie' && composer.basDe(v.piste) === null && g.bas >= min && g.bas <= max)
      atelier.noterEcran(`composer.bas.${v.piste}`, g.bas);
    atelier.faire(o, this.numero(geste));
  }

  /** À l'arrêt, un pas posé se fait entendre, comme à la souris ; en lecture, la boucle le joue à son tour. */
  private donnerLaNote(v: PasVise): void {
    if (atelier.joue || atelier.ecoute !== null) return;
    this.lacherLApercu();
    const g = new GrilleDePiste(atelier.projet, v.piste, composer.basDe(v.piste));
    const r = rangeeDuHaut(g, v.rangee);
    const force = g.valeur(g.pasA(v.pas, r), 'velocite');
    const sonne = { notes: g.notesA(v.pas, r), fut: g.genre === 'batterie' ? r : null };
    if (sonne.fut !== null) atelier.jeu.frapper(sonne.fut, force);
    for (const n of sonne.notes) atelier.jeu.jouer(v.piste, n, force);
    this.sonnent = sonne;
    this.horloge.plusTard(APERCU, () => {
      if (this.sonnent === sonne) this.lacherLApercu();
    });
  }
  private lacherLApercu(): void {
    const sonne = this.sonnent;
    this.sonnent = null;
    if (sonne === null) return;
    if (sonne.fut !== null) atelier.jeu.lever(sonne.fut);
    for (const n of sonne.notes) atelier.jeu.relacher(n);
  }

  // --- Le clavier du MiniLab -------------------------------------------------------------------------------

  /** La piste que jouent les claviers : celle de l'écran, sauf ce que dit le MiniLab quand il est là. */
  private pisteDuClavier(): number {
    return this.actif && this.etat.minilab.branche
      ? clavier(this.etat, this.image, this.reglages).piste
      : atelier.piste;
  }

  /** Où est ce qu'on vient de jouer : d'abord la piste du clavier, qui n'est pas toujours celle de l'écran. */
  private pisteAGarder(): number | null {
    if (atelier.ecoute !== null) return null;
    const { minilab } = this.etat;
    const duClavier = !minilab.branche
      ? atelier.piste
      : this.reglages.clavier === 'melodie'
        ? MELODIE
        : this.reglages.lies || !this.etat.apc.branche
          ? atelier.piste
          : minilab.piste;
    return [duClavier, atelier.piste].find((t) => (atelier.prises.nombres[t] ?? 0) > 0) ?? null;
  }
  private garder(): void {
    const piste = this.pisteAGarder();
    if (piste === null) return;
    if (piste === atelier.piste) {
      atelier.capturer();
      return;
    }
    // La même capture (atelier.capturer), sur une piste que l'écran ne montre pas : on ne la quitte pas pour autant.
    const ici = atelier.magasin.position?.pas_morceau ?? 0;
    const prise = capturer(atelier.projet, piste, atelier.prises.retirer(piste), ici);
    if (prise === null) return;
    atelier.faire(prise.operation);
    atelier.annoncer(CLAVIERS.capture(prise.pas, TRANCHES[piste]?.nom ?? ''));
  }

  // --- Les lumières ----------------------------------------------------------------------------------------

  private envoyer(a: NomAppareil, messages: Uint8Array): boolean {
    const sortie = this.presents[a]?.sortie ?? null;
    return sortie !== null && atelier.magasin.envoyer({ type: 'midi_envoyer', id: sortie, messages });
  }

  /** Les lumières partiront à la fin de la tâche en cours, ou dès que l'appareil peut en prendre d'autres. */
  private allumerBientot(): void {
    if (this.lumierePrevue || !(this.etat.apc.branche || this.etat.minilab.branche)) return;
    this.lumierePrevue = true;
    this.horloge.bientot(() => this.allumer());
  }
  private allumer(): void {
    const reste = this.derniereLumiere + ENTRE_DEUX_LUMIERES - this.horloge.maintenant();
    if (reste > 0) {
      this.horloge.plusTard(Math.ceil(reste), () => this.allumer());
      return;
    }
    this.lumierePrevue = false;
    if (!this.actif) return;
    const apres = lumieres(this.etat, this.image, this.reglages);
    for (const a of APPAREILS) {
      if (!this.etat[a].branche) continue;
      const ecart = ecartDesLumieres(this.envoyees[a], apres[a]);
      if (ecart.length === 0) continue;
      this.derniereLumiere = this.horloge.maintenant();
      if (this.envoyer(a, bout(ecart))) this.envoyees[a] = apres[a];
      this.montrees = { ...this.montrees, [a]: apres[a] };
    }
  }
}

/** Ceux de l'app : entree.ts les branche. */
export const manettes = new Manettes();
