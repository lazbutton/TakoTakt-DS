// Les rôles des contrôleurs dans la fenêtre d'aujourd'hui (S71) : ce qu'elle leur montre, et ce que font leurs actions.
// Ce que fait chaque bouton est décidé dans modele/manettes/. Il part avec cette fenêtre (S115) : celui de la fenêtre à
// deux modes est de-compo.svelte.ts.
import { NOMBRES } from '../../../gen/registre';
import { BATTERIE, type Operation } from '../../../modele';
import {
  brancher,
  clavier,
  commandeDe,
  debrancher,
  EFFETS_DOSES,
  ETAT_NEUF,
  futDeColonne,
  lumieres,
  pisteDeColonne,
  pisteDuMinilab,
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
  type PasVise,
  type Suite,
} from '../../../modele/manettes';
import { composer } from '../../lieux/composer/composer.svelte';
import { GrilleDePiste } from '../../lieux/composer/grille';
import { COLONNES } from '../../lieux/jouer/colonnes';
import { estIsolee, isoler } from '../../lieux/jouer/gestes';
import { atelier } from '../atelier.svelte';
import { lieux, type Manettes as Montrees } from '../lieux.svelte';
import { live } from '../live.svelte';
import { nomDuSon } from '../vues';
import { Apercu } from './apercu';
import { garder, pisteAGarder } from './garder';
import { dUnSeulGeste, Gestes } from './gestes';
import type { Hote, Jeu } from './jeu';
import { mesureDeLaPage, moitieDe, pageDe } from './pages';
import { poser, prendreLaNote, rangeeDuHaut, retirer } from './pas';
import { SonsDACote } from './sons.svelte';

/** D'où peut partir la grille de la Mélodie, en échelons de la gamme : ses huit notes existent (Composer). */
const LA_MELODIE_PART_DE = [7, 66] as const;
/** Ce que dure la lueur d'un fût frappé d'un pad (ms) : un fût se frappe, il ne se relâche pas. */
const ECLAIR = 120;
const MELODIE = 3;

const PISTES = Array.from({ length: NOMBRES.pistes_ds }, (_, t) => t);

export class RolesDesLieux implements Jeu {
  /** Ce que les rôles retiennent : ce qui est tenu, Shift, la vue de l'APC. */
  etat = $state.raw<Etat>(ETAT_NEUF);
  /** Le fût choisi, quand la colonne choisie est Kick, Caisse ou Charley : l'écran, lui, ne choisit que des pistes. */
  private fut = $state<number | null>(null);
  /** La page demandée par l'APC ; elle vaut tant que l'écran regarde sa mesure. */
  private page = $state(0);

  private readonly gestes = new Gestes();
  private readonly sons = new SonsDACote();
  private readonly apercu: Apercu;
  private readonly gardees = PISTES.map(() => ({
    de: [] as readonly unknown[],
    grille: { rangees: 0, notes: [] } as Grille,
  }));

  constructor(private readonly hote: Hote) {
    this.apercu = new Apercu(hote.horloge);
  }

  // --- Ce que l'app montre ---------------------------------------------------------------------------------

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
  private readonly aGarder = $derived.by(() => this.ouGarder() !== null);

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

  branche(a: NomAppareil): boolean {
    return this.etat[a].branche;
  }
  get programme(): 'daw' | 'arturia' | null {
    return this.etat.minilab.programme;
  }
  brancher(a: NomAppareil): void {
    this.executer(brancher(this.etat, a));
  }
  debrancher(a: NomAppareil): void {
    if (a === 'apc') this.apercu.lacher();
    this.executer(debrancher(this.etat, a));
  }
  saluer(a: NomAppareil): void {
    for (const x of brancher(ETAT_NEUF, a).actions) this.faire(x);
  }

  observer(): void {
    // Un fût choisi l'est tant que la batterie l'est.
    if (atelier.piste !== BATTERIE) this.fut = null;
    void [this.image, this.etat, lieux.mode];
  }

  /** L'app a changé, à la souris ou d'un contrôleur : ce qu'un appareil détaché garde pour lui doit l'apprendre, et
   * l'écran doit le dire. Rien ne bouge si rien n'a changé. */
  suivre(): void {
    this.etat = suivre(this.etat, this.image, this.hote.reglages);
    const { colonnes, longueur } = composer.grille;
    const moitie = moitieDe(this.laPage, lieux.mesure, colonnes, longueur);
    if (composer.moitie !== moitie) composer.moitie = moitie;
    this.direALEcran();
  }

  /** La barre, le dock et les lieux montrent ce qui est branché. Les repères ne mentent pas : ils se taisent si les pads
   * montrent autre chose que l'écran, ou si le MiniLab tient une autre piste. Le mode complet s'en passe. */
  private direALEcran(): void {
    const { apc, minilab } = this.etat;
    const { padsSuivent, lies } = this.hote.reglages;
    const juste =
      (!apc.branche || padsSuivent) &&
      (!minilab.branche || pisteDuMinilab(this.etat, this.image, this.hote.reglages) === atelier.piste);
    const v: Montrees = {
      apc: apc.branche,
      minilab: minilab.branche,
      bcr: false,
      lies,
      reperes: this.hote.reperes && juste && lieux.mode === 'simple' && (apc.branche || minilab.branche),
    };
    if (JSON.stringify(v) !== JSON.stringify(lieux.manettes)) lieux.manettes = v;
  }

  lumieres(): Lumieres {
    return lumieres(this.etat, this.image, this.hote.reglages);
  }

  // --- Ce qui arrive ---------------------------------------------------------------------------------------

  commandeDe(m: Message): Commande | null {
    return commandeDe(m, this.hote.reglages);
  }

  recevoir(ev: Evenement): void {
    const avant = this.etat;
    this.executer(recevoir(avant, this.image, this.hote.reglages, ev));
    this.montrerLePasTenu(avant);
  }

  private executer(s: Suite): void {
    this.etat = s.etat;
    for (const a of dUnSeulGeste(s.actions)) this.faire(a);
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
        garder(this.ouGarder());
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
        atelier.jeu.frapper(BATTERIE, a.fut, a.velocite);
        this.hote.horloge.plusTard(ECLAIR, () => atelier.jeu.lever(a.fut));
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
        this.hote.envoyer(a.appareil, a.octets);
        return;
      case 'rallumer':
        this.hote.rallumer(a.appareil);
    }
  }

  private numero(geste: number): number {
    const tenu = Object.values(this.etat.apc.tenus).some((t) => t.quoi === 'pas' && t.geste === geste);
    return this.gestes.numero(geste, tenu, this.hote.horloge.maintenant());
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

  private donnerLaNote(v: PasVise): void {
    if (atelier.joue) return;
    const g = new GrilleDePiste(atelier.projet, v.piste, composer.basDe(v.piste));
    const r = rangeeDuHaut(g, v.rangee);
    const force = g.valeur(g.pasA(v.pas, r), 'velocite');
    this.apercu.donner({ tranche: v.piste, notes: g.notesA(v.pas, r), fut: g.genre === 'batterie' ? r : null }, force);
  }

  // --- Le clavier du MiniLab -------------------------------------------------------------------------------

  /** Celle de l'écran, sauf ce que dit le MiniLab quand il est là. */
  pisteDuClavier(): number {
    return this.etat.minilab.branche ? clavier(this.etat, this.image, this.hote.reglages).piste : atelier.piste;
  }

  /** D'abord la piste du clavier, qui n'est pas toujours celle de l'écran. */
  private ouGarder(): number | null {
    const { minilab } = this.etat;
    const duClavier = !minilab.branche
      ? atelier.piste
      : this.hote.reglages.clavier === 'melodie'
        ? MELODIE
        : this.hote.reglages.lies || !this.etat.apc.branche
          ? atelier.piste
          : minilab.piste;
    return pisteAGarder([duClavier, atelier.piste]);
  }
}
