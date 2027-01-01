// La sonothèque ouverte : ses sons (ceux d'usine et les miens), les filtres, ce qu'on écoute, et les gestes (écouter
// sans charger, charger, garder, effacer). L'écran et l'en-tête de piste s'en servent : il n'y en a qu'une.
import { SvelteMap } from 'svelte/reactivity';

import { NOMBRES } from '../../../gen/registre';
import {
  estUnKit,
  FAMILLES,
  FAMILLES_DE_LA_SORTE,
  famillesPour,
  GARDES,
  sonDeLaPiste,
  sorteDe as sorteDeLaPiste,
  sonProche,
  type Caractere,
  type Famille,
  type FichierSon,
  type Garde as AGarder,
  type Json,
  type Projet,
  type SonIndexe,
} from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { Garde, parmi } from '../../etat/garder';
import { magasin } from '../../etat/magasin.svelte';
import { SONOTHEQUE as T } from '../../textes/sonotheque';
import { nomDuSon } from '../../etat/vues';
import {
  aMettreAuxCoins,
  compter,
  convient,
  dansLOrdre,
  entreeDe,
  entreeDeLaDs,
  entreesDe,
  filtrer,
  gardesEnTete,
  ORIGINES,
  parFamilles,
  places,
  voisinDeFamille,
  type Entree,
  type Origine,
  type Sorte,
} from './catalogue';
import { plusProches, voisins } from './carte';
import { estModifie, estVariationDe, nomSansVariation, numeroDeVariation, operationCharger } from './charger';
import { ajouter, lireMiens, nomLibre, retirer, stockage, type Mien, type Rangement } from './miens';
import { epingles } from '../batterie/choix';
import { MELANGEURS, type Melangeurs } from './melangeurs';
import { INDEX, lireUsine } from './sources';
import { Tri } from './tri.svelte';
import { Souches, traceDe } from './variations';

/** D'où viennent les sons d'usine : l'app a les siens, un essai ou la galerie en donnent d'autres. */
export interface Source {
  readonly index: readonly SonIndexe[];
  lire(id: string): Promise<FichierSon>;
}

export type Mode = 'note' | 'boucle';
const CLE_MODE = 'sonotheque.ecoute';
const CLE_GARDEES = 'sonotheque.pousses';
/** La note qu'on entend quand la boucle ne la fait pas entendre : assez longue pour que le son ait le temps de monter,
 * et pour qu'une texture se déploie. */
const NOTE_MS = { courte: 800, texture: 2000, longue: 4000 } as const;
/** Un kit s'écoute fût après fût, à cet écart. */
const ECART_FUTS_MS = 250;

/** Ce qu'on écoute sans l'avoir chargé. */
export interface Ecoutee {
  /** L'identifiant qui ira dans le projet (« nappes/choeur »). */
  readonly id: string;
  readonly son: FichierSon;
  /** Ce qu'on dit : « Chœur », « Variation 3 ». */
  readonly nom: string;
  /** Une variation ou un croisement, que « Charger » et « Garder » prennent comme il est. */
  readonly invente: boolean;
  /** Il est tiré du son de la piste : il en garde le fader. */
  readonly garderLeFader: boolean;
}

/** Ce dont partent Varier et Croiser. */
export interface Depart {
  readonly id: string;
  readonly son: FichierSon;
  readonly garderLeFader: boolean;
}

/** Ce que montre la liste d'une piste (pourLaPiste). */
export interface PourLaPiste {
  /** « restants » : tous sauf les jetés (sans rien dire, c'est cela) ; « gardes » : eux seuls ; « tous » : les jetés
   * aussi, à leur place dans l'ordre du nom. */
  readonly montrer?: 'restants' | 'gardes' | 'tous';
}

/** Un son à un coin de « Croiser ». */
export interface Coin {
  readonly id: string;
  readonly nom: string;
  readonly son: FichierSon;
}

/** Une famille, ou aucune : toutes. */
const PAS_DE_FAMILLE = '';
type NomFamille = (typeof FAMILLES)[number] | typeof PAS_DE_FAMILLE;
const uneFamille = (v: Json): v is NomFamille => v === PAS_DE_FAMILLE || FAMILLES.some((f) => f === v);
const unBooleen = (v: Json): v is boolean => typeof v === 'boolean';
export const RAYON = { min: 5, max: 50, defaut: 20 } as const;
const unRayon = (v: Json): v is number => typeof v === 'number' && v >= RAYON.min && v <= RAYON.max;
export const ECART = { min: 0, max: 100, defaut: 25 } as const;
const unEcart = (v: Json): v is number => typeof v === 'number' && v >= ECART.min && v <= ECART.max;

function sorteDe(m: Mien): Sorte {
  const s = m.son;
  return {
    id: m.id,
    nom: s.nom,
    famille: s.famille,
    caracteres: s.caracteres,
    description: s.description,
    ds: s.ds,
    pousseDe: '',
    forme: [],
    mesures: null,
  };
}

export class Sonotheque {
  private source = $state.raw<Source>({ index: INDEX, lire: lireUsine });
  private readonly rangement: Rangement;
  private miens = $state.raw<readonly Mien[]>([]);
  private readonly usine = new SvelteMap<string, FichierSon>();

  private readonly gardeFamille = new Garde<NomFamille>('sonotheque.famille', PAS_DE_FAMILLE, uneFamille);
  private readonly gardeRayon = new Garde('sonotheque.rayon', RAYON.defaut as number, unRayon);
  private readonly gardeVoisins = new Garde('sonotheque.voisins', false, unBooleen);
  private readonly gardeEcart = new Garde('sonotheque.ecart', ECART.defaut as number, unEcart);
  private readonly gardeGarde = new Garde('sonotheque.garde', 1, parmi(GARDES.length));

  origines = $state.raw<readonly Origine[]>(ORIGINES);
  caracteres = $state.raw<readonly Caractere[]>([]);
  recherche = $state('');
  /** Les sons qu'on veut entendre et charger en version poussée. */
  private pousses = $state.raw<readonly string[]>([]);
  private leMode = $state<Mode>('boucle');
  private dernier = $state.raw<Ecoutee | null>(null);
  /** Chaque écoute, chargement ou départ a son numéro : une lecture lente qui arrive après ne fait rien. */
  private tour = 0;
  private note: ReturnType<typeof setTimeout> | undefined;
  private noteTenue: number | null = null;
  private graines = 1;
  /** La graine des variations : « Encore » en prend une autre. */
  graine = $state(1);
  /** Qui mêle et varie les sons : les modèles de S31 ; un essai y met les siens. */
  melangeurs = $state.raw<Melangeurs>(MELANGEURS);
  /** Les dernières variations faites, et de quoi. */
  private faites = $state.raw<{ readonly recette: string; readonly sons: readonly FichierSon[] } | null>(null);
  /** Le point de « Croiser », de gauche à droite et de haut en bas. */
  croisement = $state.raw({ x: 0.5, y: 0.5 });
  /** Les sons qu'on a mis aux coins ; les autres viennent du départ et de ses voisins. */
  private poses = $state.raw<readonly (string | null)[]>([null, null, null, null]);
  /** Les variations chargées depuis que l'app est ouverte : de quoi dire si on les a retouchées. */
  private readonly variationsChargees: FichierSon[] = [];
  private departDInvente = $state.raw<Depart | null>(null);
  private readonly souches = new Souches();
  /** Le tri à l'oreille : les gardés, les jetés, où l'on s'est arrêté (tri.svelte.ts). */
  readonly tri: Tri;

  constructor(rangement: Rangement = stockage()) {
    this.rangement = rangement;
    this.tri = new Tri(rangement, () => this.entrees);
    this.relire();
  }

  /** Relit « Mes sons », le tri et les préférences : au lancement, et quand un essai en pose. */
  relire(): void {
    this.tri.relire();
    this.miens = lireMiens(this.rangement);
    const mode = this.rangement.getItem(CLE_MODE);
    this.leMode = mode === 'note' ? 'note' : 'boucle';
    try {
      const v: unknown = JSON.parse(this.rangement.getItem(CLE_GARDEES) ?? '[]');
      this.pousses = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      this.pousses = [];
    }
  }

  /** Un essai, la galerie : d'autres sons d'usine que ceux de l'app. */
  utiliser(source: Source): void {
    this.rendre();
    this.source = source;
    this.usine.clear();
  }

  // --- Les sons -----------------------------------------------------------------------------------

  /** L'index des sons d'usine. */
  get index(): readonly SonIndexe[] {
    return this.source.index;
  }

  readonly entrees = $derived.by(() => entreesDe(this.source.index, this.miens.map(sorteDe)));
  readonly placesCarte = $derived.by(() => places(this.entrees));
  /** Une piste qui est un kit ne prend que des kits, et les autres n'en prennent aucun. */
  readonly kits = $derived.by(() => atelier.kit);
  readonly comptes = $derived.by(() => compter(this.entrees, this.origines, this.kits));
  /** La famille choisie (un kit n'en a qu'une). */
  get famille(): NomFamille {
    return this.kits ? PAS_DE_FAMILLE : this.gardeFamille.v;
  }
  get voisinage(): boolean {
    return this.gardeVoisins.v;
  }
  choisirFamille(f: NomFamille): void {
    this.gardeFamille.v = f;
    this.gardeVoisins.v = false;
  }
  montrerVoisins(): void {
    this.gardeVoisins.v = true;
    this.gardeFamille.v = PAS_DE_FAMILLE;
  }
  get rayon(): number {
    return this.gardeRayon.v;
  }
  set rayon(v: number) {
    this.gardeRayon.v = Math.min(RAYON.max, Math.max(RAYON.min, Math.round(v)));
  }
  get mode(): Mode {
    return this.leMode;
  }
  basculerMode(): void {
    this.leMode = this.leMode === 'note' ? 'boucle' : 'note';
    this.noter(CLE_MODE, this.leMode);
  }
  basculerOrigine(o: Origine): void {
    this.origines = this.origines.includes(o) ? this.origines.filter((x) => x !== o) : [...this.origines, o];
  }
  basculerCaractere(c: Caractere): void {
    this.caracteres = this.caracteres.includes(c) ? this.caracteres.filter((x) => x !== c) : [...this.caracteres, c];
  }

  /** Celui autour duquel on regarde : celui qu'on écoute, sinon celui de la piste. */
  readonly autour = $derived.by(() => {
    const e = this.ecoute;
    if (e !== null) return entreeDe(this.entrees, e.id);
    return this.deLaPiste(atelier.projet, atelier.piste);
  });

  /** Le son de la sonothèque d'où vient celui de la piste : son origine, sinon le son de la DS dont il est proche. */
  deLaPiste(p: Projet, tranche: number): Entree | null {
    const piste = p.pistes[tranche];
    if (piste === undefined) return null;
    if (piste.son.origine !== '') return entreeDe(this.entrees, piste.son.origine);
    if (p.origine === null || estUnKit(tranche, piste)) return null;
    const prereglage = piste.ds.prereglage;
    const nom = typeof prereglage === 'string' ? prereglage : sonProche(p, tranche)?.nom;
    return nom === undefined ? null : entreeDeLaDs(this.entrees, nom);
  }

  /** Ce que montre la liste. */
  readonly liste = $derived.by(() => {
    const l = filtrer(this.entrees, {
      famille: this.voisinage || this.famille === PAS_DE_FAMILLE ? null : this.famille,
      origines: this.origines,
      caracteres: this.caracteres,
      recherche: this.recherche,
      kits: this.kits,
    });
    if (!this.voisinage || this.autour === null) return l;
    const id = this.autour.son.id;
    return dansLOrdre(l, [id, ...voisins(this.placesCarte, id, this.rayon)]);
  });

  /**
   * Les sons pour cette piste, comme une feuille les montre : les familles de sa sorte d'abord (FAMILLES_DE_LA_SORTE),
   * puis les autres ; dans chacune, les gardés en tête, et l'ordre du nom. Un kit n'a que des kits. Chercher ou filtrer
   * dedans : « filtrer » (catalogue.ts), qui garde l'ordre. Aucun son : il n'y a pas de piste à cette tranche.
   */
  pourLaPiste(tranche: number, { montrer = 'restants' }: PourLaPiste = {}): readonly Entree[] {
    const etat = (e: Entree) => this.tri.etat(e);
    const voulu = (e: Entree): boolean =>
      montrer === 'tous' || (montrer === 'gardes' ? etat(e) === 'garde' : etat(e) !== 'jete');
    return gardesEnTete(this.aTrier(tranche).filter(voulu), etat);
  }

  /** Les mêmes familles, dans le même ordre, et tous leurs sons par nom : l'ordre où on les trie à l'oreille. Garder ou
   * jeter n'y déplace rien. */
  aTrier(tranche: number): readonly Entree[] {
    const sorte = sorteDeLaPiste(atelier.projet, tranche);
    return sorte === null ? [] : parFamilles(this.entrees, famillesPour(sorte));
  }

  // --- La version poussée -------------------------------------------------------------------------

  estPousse(e: Entree): boolean {
    return e.pousse !== null && this.pousses.includes(e.son.id);
  }
  choisirPousse(e: Entree, oui: boolean): void {
    if (e.pousse === null) return;
    this.pousses = oui
      ? [...this.pousses.filter((x) => x !== e.son.id), e.son.id]
      : this.pousses.filter((x) => x !== e.son.id);
    this.noter(CLE_GARDEES, JSON.stringify(this.pousses));
  }
  private sorteChoisie(e: Entree): Sorte {
    return this.estPousse(e) && e.pousse !== null ? e.pousse : e.son;
  }

  // --- Les fichiers -------------------------------------------------------------------------------

  /** Le son de cet identifiant, s'il est déjà là : sinon null, et on va le chercher (charger). */
  dejaLu(id: string): FichierSon | null {
    return this.miens.find((m) => m.id === id)?.son ?? this.usine.get(id) ?? null;
  }
  /** Le son de cet identifiant ; null (et on le dit) s'il ne se lit pas. */
  async fichier(id: string): Promise<FichierSon | null> {
    const deja = this.dejaLu(id);
    if (deja !== null) return deja;
    const sorte = this.source.index.find((s) => s.id === id);
    if (sorte === undefined) return null;
    try {
      const son = await this.source.lire(id);
      this.usine.set(id, son);
      return son;
    } catch (e) {
      console.warn(`${id} : ${String(e)}`);
      atelier.annoncer(T.annonces.illisible(sorte.nom), true);
      return null;
    }
  }

  // --- Écouter ------------------------------------------------------------------------------------

  /** Ce qu'on écoute ; l'app la défait dès qu'on agit sur le projet. */
  get ecoute(): Ecoutee | null {
    return atelier.essai === null ? null : this.dernier;
  }

  /** Fait entendre ce son de la liste, sur la piste qu'on regarde. Lu trop tard, quand on en regarde une autre, il ne fait
   * rien ; « charger » de même. */
  async ecouter(e: Entree): Promise<void> {
    const [tour, la] = [++this.tour, atelier.piste];
    const sorte = this.sorteChoisie(e);
    const son = await this.fichier(sorte.id);
    if (son !== null && tour === this.tour && atelier.piste === la)
      this.essayer({ id: sorte.id, son, nom: son.nom, invente: false, garderLeFader: false });
  }

  /**
   * Fait entendre un son qui n'est pas dans la liste : une variation, un croisement. « note » : une note si la boucle ne
   * le fait pas entendre (pas à chaque mouvement d'un glissé).
   */
  essayerInvente(son: FichierSon, nom: string, note = true): void {
    const depart = this.depart;
    ++this.tour;
    this.departDInvente = depart;
    this.essayer({ id: depart.id, son, nom, invente: true, garderLeFader: depart.garderLeFader }, note);
  }

  // --- Varier et Croiser --------------------------------------------------------------------------

  /** Le son dont partent les variations : celui qu'on écoute, sinon celui de la piste. Il ne change pas quand on
   * écoute l'une d'elles. */
  readonly depart = $derived.by((): Depart => {
    const e = this.ecoute;
    if (e !== null && !e.invente) return { id: e.id, son: e.son, garderLeFader: false };
    if (e !== null && this.departDInvente !== null) return this.departDInvente;
    return this.departDe(atelier.projet, atelier.piste);
  });
  /** Le son de cette piste, comme point de départ. */
  private departDe(p: Projet, tranche: number): Depart {
    const venu = p.pistes[tranche]?.son.origine || (this.deLaPiste(p, tranche)?.son.id ?? '');
    return { id: venu, son: this.sonDeLaPiste(p, tranche), garderLeFader: true };
  }

  get ecart(): number {
    return this.gardeEcart.v;
  }
  set ecart(v: number) {
    this.gardeEcart.v = Math.min(ECART.max, Math.max(ECART.min, Math.round(v)));
  }
  get aGarder(): AGarder {
    return GARDES[this.gardeGarde.v] ?? 'rien';
  }
  gardeSuivante(): void {
    this.gardeGarde.v = (this.gardeGarde.v + 1) % GARDES.length;
  }
  encore(): void {
    this.graine = ++this.graines;
  }

  /**
   * « Vary », sur place : pose une autre version du son de la piste, qu'on entend dans la boucle ; une annulation par
   * appui. Chaque appui part du son d'origine, à « Écart » de lui, avec une graine de plus : jamais deux fois la même,
   * même après une annulation. Une variation retouchée devient un son d'origine à son tour (variations.ts).
   * « geste » : plusieurs appuis d'un même geste (une molette qu'on tourne) s'annulent d'un coup.
   */
  varier(geste?: number): void {
    this.rendre();
    const tranche = atelier.piste;
    if (atelier.projet.pistes[tranche] === undefined) return;
    const souche = this.souches.de(traceDe(atelier.projet, tranche), () => {
      const depart = this.departDe(atelier.projet, tranche);
      return { depart, derniere: numeroDeVariation(depart.son.nom) };
    });
    const { depart } = souche;
    const n = ++souche.derniere;
    let son: FichierSon;
    try {
      son = this.melangeurs.uneVariation(depart.son, n, this.ecart / 100, this.aGarder);
    } catch (e) {
      console.warn(String(e));
      atelier.annoncer(T.annonces.illisible(depart.son.nom), true);
      return;
    }
    const nommee = { ...son, nom: T.varier.variationDe(nomSansVariation(depart.son.nom), n) };
    this.variationsChargees.push(nommee);
    this.poser(depart.id, nommee, depart.garderLeFader, geste);
    this.souches.noter(traceDe(atelier.projet, tranche), souche);
  }

  /** De quoi sont faites les variations qu'il faut montrer. */
  readonly recette = $derived(JSON.stringify([this.depart.son, this.graine, this.ecart, this.aGarder]));
  /** Les huit variations faites ; aucune avant la première fois. */
  get variations(): readonly FichierSon[] {
    return this.faites?.sons ?? [];
  }
  /** Fausse tant que celles qu'on montre ne sont pas celles de la recette. */
  get variationsAJour(): boolean {
    return this.faites?.recette === this.recette;
  }
  /** Les fait, si ce n'est pas déjà fait : quelques dixièmes de seconde, à ne lancer qu'une fois l'écran peint. */
  faireVariations(): void {
    if (this.variationsAJour) return;
    const recette = this.recette;
    let sons: readonly FichierSon[] = [];
    try {
      sons = this.melangeurs.varier(this.depart.son, this.graine, this.ecart / 100, this.aGarder);
    } catch (e) {
      console.warn(String(e));
      atelier.annoncer(T.annonces.illisible(this.depart.son.nom), true);
    }
    this.faites = { recette, sons };
  }

  /** Les quatre sons aux coins : haut gauche, haut droit, bas gauche, bas droit. */
  readonly coins = $derived.by((): readonly [Coin, Coin, Coin, Coin] => {
    const depart = this.depart;
    const id = this.autour?.son.id;
    // Un kit et un instrument ne se croisent pas : la batterie ne garde que les kits, les autres pistes le reste.
    const seCroise = (v: string): boolean => {
      const e = entreeDe(this.entrees, v);
      return e !== null && convient(e, this.kits);
    };
    // Les voisins du départ sur la carte, sinon les premiers de la liste, pour les coins qu'on n'a pas remplis.
    const proches = (id === undefined ? [] : plusProches(this.placesCarte, id, 8)).filter(seCroise);
    const reste = this.entrees.filter((e) => convient(e, this.kits)).map((e) => e.son.id);
    const poses = this.poses.map((v) => (v !== null && seCroise(v) ? v : null));
    const libres = aMettreAuxCoins(proches, reste, [id, ...poses]);
    const coin = (rang: number): Coin => {
      const pose = poses[rang] ?? null;
      if (rang === 0 && pose === null) return { id: depart.id, nom: depart.son.nom, son: depart.son };
      const v = pose ?? libres.shift() ?? null;
      const e = v === null ? null : entreeDe(this.entrees, v);
      return e === null || v === null
        ? { id: depart.id, nom: depart.son.nom, son: depart.son }
        : { id: v, nom: e.son.nom, son: this.dejaLu(v) ?? depart.son };
    };
    return [coin(0), coin(1), coin(2), coin(3)];
  });

  /** Met le son écouté, sinon celui de la piste (ou celui qu'on nomme), dans ce coin. */
  poserAuCoin(rang: number, choisi?: string): void {
    const id = choisi ?? (this.ecoute === null || this.ecoute.invente ? this.depart.id : this.ecoute.id);
    if (id === '') return;
    this.poses = this.poses.map((p, i) => (i === rang ? id : p));
    void this.fichier(id);
  }

  /** Déplace le point, sans rien faire entendre. */
  placerPoint(x: number, y: number): void {
    this.croisement = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
  }
  /** Fait entendre le mélange au point : une quinzaine de millisecondes, à un appel par image au plus. */
  croiserIci(note: boolean): void {
    const [a, b, c, d] = this.coins;
    let son: FichierSon;
    try {
      son = this.melangeurs.croiser([a.son, b.son, c.son, d.son], this.croisement.x, this.croisement.y);
    } catch (e) {
      console.warn(String(e));
      atelier.annoncer(T.annonces.illisible(T.croiser.croisement), true);
      return;
    }
    this.essayerInvente(son, T.croiser.croisement, note);
  }

  private essayer(e: Ecoutee, note = true): void {
    const tranche = atelier.piste;
    try {
      atelier.essayer(
        operationCharger(atelier.projet, tranche, e.id, e.son, e.garderLeFader, epingles.lire()).operation,
      );
    } catch (erreur) {
      console.warn(String(erreur));
      atelier.annoncer(T.annonces.illisible(e.nom), true);
      return;
    }
    if (atelier.essai === null) return;
    this.dernier = e;
    // La boucle qui joue fait entendre le son ; sans elle, ou si on le demande, une note.
    if (note && (this.leMode === 'note' || !atelier.joue)) this.donnerLaNote(tranche, e);
  }

  private donnerLaNote(tranche: number, e: Ecoutee): void {
    this.lacher();
    const attaque = this.source.index.find((s) => s.id === e.id)?.mesures.attaque ?? 0;
    const base = e.son.famille === 'textures' ? NOTE_MS.texture : NOTE_MS.courte;
    const duree = Math.min(NOTE_MS.longue, Math.max(base, attaque + 600));
    if (atelier.estUnKit(tranche)) {
      this.frapperLesFuts(tranche, 0);
      return;
    }
    atelier.jeu.jouer(tranche, e.son.note, 100);
    this.noteTenue = e.son.note;
    this.note = setTimeout(() => this.lacher(), duree);
  }
  /** Le kit écouté, un fût après l'autre, tant qu'on l'écoute. */
  private frapperLesFuts(tranche: number, fut: number): void {
    atelier.jeu.frapper(tranche, fut, 100, false);
    atelier.jeu.lever(fut);
    if (fut + 1 < NOMBRES.futs)
      this.note = setTimeout(() => {
        if (this.ecoute !== null) this.frapperLesFuts(tranche, fut + 1);
      }, ECART_FUTS_MS);
  }
  private lacher(): void {
    clearTimeout(this.note);
    if (this.noteTenue === null) return;
    atelier.jeu.relacher(this.noteTenue);
    this.noteTenue = null;
  }

  /** Rend à la piste le son qu'elle avait. */
  rendre(): void {
    ++this.tour;
    this.lacher();
    atelier.finirEssai();
    this.dernier = null;
  }

  // --- Charger, garder ----------------------------------------------------------------------------

  /** Charge ce son de la liste sur la piste. « geste » : ceux d'un même geste s'annulent d'un coup. */
  async charger(e: Entree, geste?: number): Promise<void> {
    const [tour, la] = [++this.tour, atelier.piste];
    const sorte = this.sorteChoisie(e);
    const son = await this.fichier(sorte.id);
    if (son !== null && tour === this.tour && atelier.piste === la) this.poser(sorte.id, son, false, geste);
  }
  /** Charge ce qu'on écoute : un son, une variation (la piste en prend le nom), un croisement. */
  chargerEcoute(): void {
    const e = this.ecoute;
    if (e === null) return;
    const variation = e.invente && nomSansVariation(e.nom) !== e.nom;
    const son = variation ? { ...e.son, nom: e.nom } : e.son;
    if (variation) this.variationsChargees.push(son);
    this.poser(e.id, son, e.garderLeFader);
  }
  private poser(id: string, son: FichierSon, garderLeFader: boolean, geste?: number): void {
    ++this.tour;
    const tranche = atelier.piste;
    let a;
    try {
      a = operationCharger(atelier.projet, tranche, id, son, garderLeFader, epingles.lire());
    } catch (erreur) {
      console.warn(String(erreur));
      atelier.annoncer(T.annonces.illisible(son.nom), true);
      return;
    }
    this.lacher();
    atelier.faire(a.operation, geste);
    this.dernier = null;
    if (a.faderRemis) atelier.annoncer(T.annonces.fader(atelier.nomDe(tranche)));
  }

  /**
   * Le son d'à côté de celui de la piste, sans le charger : dans sa famille (un kit parmi les kits), dans l'ordre du nom,
   * en tournant ; par les gardés seuls dès que le tri en a gardé un, jamais par un jeté. Les filtres de la liste n'y
   * comptent pas. « de » : partir de ce son-là plutôt que de celui de la piste. null : il n'y en a pas d'autre.
   */
  aCote(sens: -1 | 1, de?: string): Entree | null {
    const tranche = atelier.piste;
    const ici = de === undefined ? this.deLaPiste(atelier.projet, tranche) : entreeDe(this.entrees, de);
    const sorte = sorteDeLaPiste(atelier.projet, tranche);
    if (sorte === null) return null;
    // Un son sans origine connue, ou qui n'est pas de ceux que prend la piste : la première famille de sa sorte.
    const famille = ici !== null && convient(ici, this.kits) ? ici.son.famille : FAMILLES_DE_LA_SORTE[sorte][0];
    return voisinDeFamille(this.entrees, famille, ici?.son.id ?? null, sens, (e) => this.tri.etat(e));
  }

  /** Charge le son d'à côté (aCote) : « ‹ » et « › ». */
  async voisin(sens: -1 | 1): Promise<void> {
    const suivant = this.aCote(sens);
    if (suivant === null) return;
    // En revenant à ce son, on retrouve la version que la piste en avait.
    const ici = this.deLaPiste(atelier.projet, atelier.piste);
    if (ici !== null && ici.pousse !== null) {
      const pousse = ici.pousse.id === atelier.projet.pistes[atelier.piste]?.son.origine;
      if (pousse !== this.estPousse(ici)) this.choisirPousse(ici, pousse);
    }
    await this.charger(suivant);
  }

  /** La piste s'écarte-t-elle du son d'où elle vient ? Faux tant qu'on ne l'a pas lu. D'une variation, on dit qu'elle
   * est retouchée si c'est ici qu'on l'a chargée ; d'un projet rouvert, son nom dit déjà qu'elle n'est pas le son. */
  modifie(p: Projet, tranche: number): boolean {
    const { origine: id, nom } = p.pistes[tranche]?.son ?? { origine: '', nom: '' };
    const son = id === '' ? null : this.dejaLu(id);
    if (son === null) return false;
    if (!estVariationDe(nom, son.nom)) return estModifie(p, tranche, id, son);
    const siennes = this.variationsChargees.filter((v) => v.nom === nom);
    return siennes.length > 0 && siennes.every((v) => estModifie(p, tranche, id, v));
  }

  /** Le son de la piste, tel qu'il se garderait : avec ce que dit la sonothèque de celui d'où il vient. */
  sonDeLaPiste(p: Projet, tranche: number): FichierSon {
    const venu = this.deLaPiste(p, tranche);
    const id = p.pistes[tranche]?.son.origine ?? '';
    const fichier = id === '' ? null : this.dejaLu(id);
    const nom = nomDuSon(p, tranche);
    return sonDeLaPiste(p, tranche, {
      nom,
      famille: venu?.son.famille ?? deLaSorte(p, tranche).famille,
      caracteres: venu?.son.caracteres ?? [],
      description: venu?.son.description ?? '',
      auteur: T.auteur,
      note: fichier?.note ?? deLaSorte(p, tranche).note,
      ds: '',
      pousseDe: '',
    });
  }

  /** Range dans « Mes sons » ce qu'on écoute, sinon le son de la piste. */
  garder(): void {
    const ecoute = this.ecoute;
    const base = ecoute?.son ?? this.sonDeLaPiste(atelier.projet, atelier.piste);
    this.ranger(base, ecoute?.invente ? ecoute.nom : base.nom);
  }

  /** Range dans « Mes sons » le son de cette piste telle que la montre « q » ; rend son nom, null : il n'y en a pas. */
  garderDe(q: Projet, tranche: number): string | null {
    const base = this.sonDeLaPiste(q, tranche);
    return this.ranger(base, base.nom);
  }

  private ranger(base: FichierSon, voulu: string): string | null {
    // Deux sons ne portent jamais le même nom : ni l'un des miens, ni l'un de ceux de l'app, toutes familles.
    const pris = [...this.source.index, ...this.miens.map((m) => m.son)].map((son) => son.nom);
    const nom = nomLibre(voulu, pris);
    try {
      ajouter(this.rangement, { ...base, nom, auteur: T.auteur, ds: '', pousseDe: '' });
    } catch (e) {
      console.warn(String(e));
      atelier.annoncer(T.annonces.plein, true);
      return null;
    }
    this.relire();
    atelier.annoncer(T.annonces.garde(nom));
    return nom;
  }

  effacer(id: string): void {
    const nom = this.miens.find((m) => m.id === id)?.son.nom;
    if (nom === undefined) return;
    if (this.ecoute?.id === id) this.rendre();
    retirer(this.rangement, id);
    // Un son qu'on gardera plus tard pourra prendre cet identifiant : il ne doit pas hériter de son tri.
    this.tri.oublier(id);
    this.relire();
    atelier.annoncer(T.annonces.efface(nom));
  }

  private noter(cle: string, valeur: string): void {
    try {
      this.rangement.setItem(cle, valeur);
    } catch (e) {
      console.warn(`${cle} : ${String(e)}`);
    }
  }

  get pret(): boolean {
    return magasin.pret;
  }
}

/** La famille d'un son gardé d'une piste qui n'a pas de son d'usine, et la note où l'écouter, d'après sa sorte : la
 * tranche ne le dit que pour les cinq premières. */
const NOTE_DE_LA_SORTE = { accords: 60, basse: 36, arpege: 60, melodie: 72, batterie: 36 } as const;
function deLaSorte(p: Projet, tranche: number): { readonly famille: Famille; readonly note: number } {
  const sorte = sorteDeLaPiste(p, tranche) ?? 'batterie';
  return { famille: FAMILLES_DE_LA_SORTE[sorte][0], note: NOTE_DE_LA_SORTE[sorte] };
}

export const sonotheque = new Sonotheque();
