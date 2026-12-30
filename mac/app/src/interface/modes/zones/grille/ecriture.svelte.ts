// Écrire dans la grille de Compo : ce qu'elle montre (les mesures, les octaves, la gamme ou toutes les notes), ce qu'on
// y tient, et tous ses gestes. Sans écran : Pads.svelte et Rouleau.svelte lui disent sur quelle case est la main, un
// essai aussi. Les gestes sont ceux de Composer (modes/zones/grille/lois/composer.svelte.ts), sur plusieurs mesures à la fois ;
// ce qui s'ajoute : plusieurs pas choisis ensemble, la voie de la force, les mesures du motif.
//
// Un geste (un numéro de nouveauGeste) se calcule toujours depuis les pas d'avant lui, et ne vaut qu'une annulation.
//
// Ce que lisent les autres zones et les contrôleurs : ecriture.choisis, page, premiereRangee, octaves, mesures,
// changerOctave, allerALaPage. Le mode d'emploi : LISEZMOI.md.
import { TRANCHES } from '../../../../gen/registre';
import { appliquer, PAS_VIDE, projetNeuf, type Json, type Operation, type Projet } from '../../../../modele';
import { nouveauGeste } from '../../../composants/gestes';
import { ranger, versCela, type Motif } from '../../../ecrans/pas/motifs';
import { SENS } from '../../../ecrans/pas/partition';
import { pourLaPiste } from '../../../ecrans/pas/verrous';
import { atelier, type Atelier } from '../../../etat/atelier.svelte';
import { futs } from '../../../etat/futs.svelte';
import { Garde, parmi } from '../../../etat/garder';
import { lieux, MESURES, PAS_PAR_MESURE, type Lieux } from '../../../etat/lieux.svelte';
import { modes, type Modes } from '../../../etat/modes.svelte';
import { FORCES } from '../../../ecrans/morceau/force';
import { lecture } from '../../../ecrans/morceau/lecture.svelte';
import * as un from './lois/gestes';
import type { Case, Cellule } from './lois/grille';
import { idee } from './lois/idees';
import { disposer, octavesDe, type Disposition } from './geometrie';
import * as gestes from './gestes';
import { proposees } from './invite';
import { GrilleDeCompo, OCTAVE, PAGE, tenir, vueDe, type Vue } from './grille';
import { PAS_A_L_ECRAN } from '../../../etendue';

/** Ce que la main touche : une case ; près du bord droit de sa note ; avec Option, avec Maj ; plus haut ou plus bas que
 * l'appui, en pixels (la force). */
export interface Touche extends Case {
  readonly bord?: boolean;
  readonly option?: boolean;
  readonly maj?: boolean;
  readonly dy?: number;
}
/** Un geste en cours. */
interface Prise {
  readonly quoi: 'peindre' | 'gommer' | 'prendre' | 'mener' | 'tirer' | 'forcer' | 'entourer';
  readonly geste: number;
  readonly depart: Case;
  /** Le pas de la note qu'on tient, depuis le début du morceau. */
  readonly k: number;
  readonly derniere: Case;
  readonly bouge: boolean;
  readonly velocite: number;
  /** La note tenue est au bord de la grille : elle va là où est la main. */
  readonly auBord: boolean;
  /** Les pas choisis qui la suivent, elle comprise. */
  readonly ceux: readonly number[];
}
/** Un cadre blanc : une case, ou toute sa colonne (un accord se choisit en entier). */
export interface Cadre {
  readonly c: number;
  readonly r: number | null;
}
/** Des cases, d'un coin à l'autre, bords compris. */
export interface Cadran {
  readonly r0: number;
  readonly c0: number;
  readonly r1: number;
  readonly c1: number;
}

/** Ce qu'il faut monter, en pixels, pour toute la course de la force. */
const COURSE_DE_LA_FORCE = 120;
/** Combien de temps sonne ce qu'on pose sans la souris (ms). */
const APERCU = 220;
const unEchelon = (v: Json): v is number | null =>
  v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 74);
const unRang = (v: Json): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const pasDe = (rang: number): number => rang % PAS_A_L_ECRAN;
/** De quoi dessiner quand le projet n'a aucune piste : rien ne le montre, mais tout ce qui se calcule a une réponse. */
let sansPiste: Projet | null = null;

export class Ecriture {
  /** On a la main sur la grille. */
  enMain = $state(false);
  /** Les cases qu'on entoure pour les choisir (Maj et glisser). */
  entourees = $state.raw<Cadran | null>(null);
  /** La page des pads de l'APC qu'on a demandée, et l'octave qu'ils tiennent quand la grille en a deux. */
  private pageVoulue = $state(0);
  private octaveVoulue = $state(0);
  private dernierFut = $state(0);
  /** Les pas choisis ensemble ; ils ne valent que tant que le pas tenu est l'un d'eux. */
  private ensemble = $state.raw<{ readonly tranche: number; readonly rangs: readonly number[] } | null>(null);

  // Gardés avec le projet. Les deux premiers sont ceux de Composer (les mêmes clés) : on les retrouve d'une fenêtre à
  // l'autre. Une piste d'une tranche nouvelle a les siens.
  private readonly bases = TRANCHES.map((_, t) => new Garde<number | null>(`composer.bas.${t}`, null, unEchelon));
  private readonly idees = TRANCHES.map((_, t) => new Garde<number>(`composer.idee.${t}`, 0, unRang));
  private readonly gardeNotes = new Garde('compo.notes', 0, parmi(2));

  /** Y a-t-il une piste à écrire ? */
  readonly presente = $derived.by(() => this.a.projet.pistes[this.a.piste] !== undefined);
  /** La gamme seule (0), ou toutes les notes (1). */
  readonly notes = $derived.by(() => this.gardeNotes.v);
  private readonly bas = $derived.by(() => this.bases[this.a.piste]?.v ?? null);
  /** Les octaves que montre une mélodie. */
  readonly octaves = $derived.by(() => octavesDe(this.m.taille));

  readonly grille = $derived.by((): GrilleDeCompo => {
    const etendue = { bas: this.bas, octaves: this.octaves, toutes: this.notes === 1 };
    if (this.presente) return new GrilleDeCompo(this.a.projet, this.a.piste, etendue);
    return new GrilleDeCompo((sansPiste ??= projetNeuf('')), 0, etendue);
  });

  /** Les quatre mesures demandées ne tiennent pas en pads : en rouleau. */
  readonly rouleau = $derived.by(() => !this.m.enFuts && this.m.taille.rouleau);
  /** Combien de mesures se montrent, et la première. Elles vont par pages : 1 et 2, puis 3 et 4. */
  readonly montrees = $derived.by(() =>
    this.m.enFuts ? this.m.taille.futs.mesures : this.rouleau ? (this.m.voir ?? MESURES) : this.m.taille.mesures,
  );
  readonly premiere = $derived.by(() => Math.floor(this.l.mesure / this.montrees) * this.montrees);
  /** Ce qui n'a pas changé reste le même objet : une frappe ne redessine que son pad. */
  readonly vue = $derived.by(() => (this.dite = vueDe(this.grille, this.premiere, this.montrees, this.dite)));
  /** Le premier pas montré. */
  readonly debut = $derived.by(() => this.premiere * this.grille.colonnes);

  // Un par un : la place des pads ne se recalcule pas à chaque note posée.
  private readonly colonnes = $derived.by(() => this.grille.colonnes);
  private readonly parTemps = $derived.by(() => this.grille.parTemps);
  private readonly rangees = $derived.by(() => this.vue.rangees);
  /** Où tombe chaque pas à l'écran. */
  readonly disposition = $derived.by((): Disposition => {
    const t = this.m.taille;
    const dedans = {
      mesures: this.montrees,
      colonnes: this.colonnes,
      parTemps: this.parTemps,
      rangees: this.rangees,
    };
    if (!this.m.enFuts) return disposer(t, this.rouleau, dedans);
    // Les huit lignes d'un kit ont leur place à elles, tassées ou non.
    const { pad, pas, ecarts, ecartDesLignes } = t.futs;
    const d = disposer({ grille: [pas.largeur, pas.hauteur], pad, ecartPad: ecarts.pad, ecarts }, false, dedans);
    const cote = Math.min(d.pw, pad[1]);
    return { ...d, ph: pad[1], ecart: ecartDesLignes, rayon: cote >= 30 ? 7 : cote >= 20 ? 5 : 3 };
  });

  /** La case tenue : là où est sa note, si le pas en a une. Un pas redit se montre dans la mesure qu'on regarde. */
  readonly tenue = $derived.by((): Cellule | null => {
    const t = this.l.pasTenu;
    if (t === null) return null;
    const { grille: g, vue: v } = this;
    const siennes = v.colonnes.filter((x) => pasDe(g.rang(x.k, t.rangee)) === t.pas);
    const col = siennes.find((x) => Math.floor(x.k / g.colonnes) === this.l.mesure) ?? siennes[0];
    if (col === undefined) return null;
    const joue = g.genre !== 'batterie' && (g.actif(g.pasA(col.k, 0)) || !g.chante);
    const r = joue ? this.rangeeDe(col.k) : t.rangee;
    return col.cellules[Math.min(r, v.rangees - 1)] ?? null;
  });
  /** Les pas choisis, par leur rang dans la piste (à la batterie, fût × 64 + pas) : celui qu'on tient, et ceux qu'on a
   * choisis avec lui. */
  readonly choisis = $derived.by((): readonly number[] => {
    const t = this.l.pasTenu;
    if (t === null) return [];
    const tenu = (this.grille.genre === 'batterie' ? t.rangee * PAS_A_L_ECRAN : 0) + t.pas;
    const e = this.ensemble;
    return e !== null && e.tranche === this.a.piste && e.rangs.includes(tenu) ? e.rangs : [tenu];
  });
  /** Le fût que montre la voie de la force : celui du pas tenu, sinon le dernier touché. */
  readonly fut = $derived.by(() =>
    this.grille.genre === 'batterie' ? (this.l.pasTenu?.rangee ?? this.dernierFut) : 0,
  );
  /** Les cadres blancs. */
  readonly cadres = $derived.by((): readonly Cadre[] => {
    const { grille: g, vue: v, tenue, choisis } = this;
    const cadre = (x: Cellule): Cadre => ({ c: x.c, r: this.enColonne(x.c) ? null : x.r });
    if (choisis.length < 2) return tenue === null ? [] : [cadre(tenue)];
    const l: Cadre[] = [];
    for (const col of v.colonnes) {
      if (col.redite) continue;
      for (const x of col.cellules) {
        if (x.quoi !== 'note' || (g.genre === 'batterie' && g.redit(x.k, x.r)) || !choisis.includes(g.rang(x.k, x.r)))
          continue;
        l.push(cadre(x));
        if (g.genre !== 'batterie') break;
      }
    }
    return l;
  });
  /** Les noms des rangées : ceux de l'accord du pas tenu, sinon du début de ce qu'on voit. */
  readonly noms = $derived.by(() => {
    const { grille: g, vue: v, tenue, debut } = this;
    return g.rangees((debut + (tenue?.c ?? 0)) * g.partition.d, v.rangees);
  });
  /** La colonne où passe la lecture ; −1 : ailleurs, ou à l'arrêt. */
  readonly joue = $derived.by(() => {
    const { colonnes } = this.grille;
    // Au pas près tant qu'une colonne vaut un pas ou plus ; à 1/32 ou en triolets, elle change au milieu d'un pas.
    const auPas = PAS_PAR_MESURE % colonnes === 0;
    const p = this.a.ecoute !== null ? null : auPas ? lecture.position : this.a.magasin.position;
    if (p === null || p.lecture !== 1) return -1;
    const pas = Math.max(p.pas_morceau, 0) % (MESURES * PAS_PAR_MESURE);
    const c = Math.floor((pas * colonnes) / PAS_PAR_MESURE) - this.debut;
    return c >= 0 && c < this.montrees * colonnes ? c : -1;
  });
  readonly doublage = $derived.by(() => un.doublage(this.grille, this.l.mesure));

  /** Les huit pas que tiennent les pads de l'APC (0 à 7) : la page demandée tant qu'on la voit. Après la fin du motif,
   * la grille redit ses pas : les pads tiennent ceux qu'elle redit. */
  readonly page = $derived.by(() => {
    const { colonnes, bout } = this.grille;
    const m = Math.floor((this.pageVoulue * PAGE) / colonnes);
    const vue = m >= this.premiere && m < this.premiere + this.montrees;
    return (vue ? this.pageVoulue : Math.floor(this.debut / PAGE)) % Math.max(Math.ceil(bout / PAGE), 1);
  });
  /** L'échelon de la grille, compté du bas, que tient la rangée du bas des pads : 0, ou 7 pour la seconde octave. */
  readonly premiereRangee = $derived.by(() =>
    this.grille.genre === 'melodie' && this.octaves === 2 ? this.octaveVoulue * OCTAVE : 0,
  );
  /** Ce que tiennent les pads dans ce qu'on voit ; null : rien. */
  readonly pads = $derived.by((): Cadran | null => {
    const { grille: g, vue: v, page, premiereRangee } = this;
    const siennes = v.colonnes.filter((x) => Math.floor((x.k % g.bout) / PAGE) === page);
    const ecrites = siennes.filter((x) => !x.redite);
    // On ne voit que des redites : les premières.
    const l = ecrites.length > 0 ? ecrites : siennes.filter((x, i) => x.c === (siennes[0]?.c ?? 0) + i);
    const [de, a] = [l[0], l.at(-1)];
    if (de === undefined || a === undefined) return null;
    const cadran = { c0: de.c, c1: a.c, r0: 0, r1: v.rangees - 1 };
    if (g.genre !== 'melodie') return cadran;
    const parEchelon = g.toutes ? 12 / OCTAVE : 1;
    const r1 = v.rangees - 1 - Math.round(premiereRangee * parEchelon);
    return { ...cadran, r1, r0: r1 - Math.round(OCTAVE * parEchelon) };
  });

  private dite: Vue | null = null;
  private prise: Prise | null = null;
  private avant: Motif = [];
  private sonnent: readonly number[] = [];
  private frappe: number | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** Ce qu'on a copié : il passe d'une piste à l'autre, et d'un projet à l'autre. */
  private copies: gestes.Copies | null = null;
  /** La mesure qu'on a demandé à regarder depuis qu'on tient ce pas-là : c'est là qu'on collera. */
  private demandee: { readonly mesure: number; readonly tenu: Lieux['pasTenu'] } | null = null;

  constructor(
    private readonly a: Atelier,
    private readonly l: Lieux,
    private readonly m: Modes,
  ) {}

  // --- Ce qu'on regarde ------------------------------------------------------------------------------------

  private rangeeDe(k: number): number {
    const { grille: g } = this;
    const siennes = g.mesure(Math.floor(k / g.colonnes)).rangees.length;
    return g.rangeeDuPas(k, siennes) + this.vue.rangees - siennes;
  }
  /** Un accord se choisit en entier, un arpège au hasard aussi. */
  private enColonne(c: number): boolean {
    const { genre } = this.grille;
    if (genre === 'accords') return true;
    return genre === 'arpege' && (this.vue.colonnes[c]?.cellules.filter((x) => x.quoi === 'note').length ?? 0) > 1;
  }
  /** Montre cette mesure ; les pads y vont. */
  regarder(mesure: number): void {
    this.l.regarder(mesure);
    this.demandee = { mesure, tenu: this.l.pasTenu };
    this.pageVoulue = Math.floor((mesure * this.grille.colonnes) / PAGE);
  }
  allerALaPage(page: number): void {
    this.pageVoulue = Math.min(Math.max(Math.trunc(page), 0), PAS_A_L_ECRAN / PAGE - 1);
    this.l.regarder(Math.floor((this.pageVoulue * PAGE) / this.grille.colonnes));
  }
  /** La gamme seule, ou toutes les notes : à tout le projet, comme la tonalité. */
  choisirLesNotes(rang: number): void {
    this.fixer();
    this.gardeNotes.v = rang === 1 ? 1 : 0;
  }
  /** Fait monter la grille d'une mélodie de tant d'échelons. Rend faux si rien n'a bougé. */
  monter(echelons: number): boolean {
    const { grille: g } = this;
    const garde = this.bases[g.tranche];
    const bas = tenir(g.gamme, g.bas + echelons, this.octaves);
    if (g.genre !== 'melodie' || garde === undefined || bas === g.bas) return false;
    garde.v = bas;
    return true;
  }
  /** Une octave plus haut (1) ou plus bas (−1), pour les pads : l'autre octave de la grille si elle en montre deux,
   * sinon la grille elle-même. */
  changerOctave(sens: 1 | -1): boolean {
    if (this.grille.genre === 'melodie' && this.octaves === 2 && this.octaveVoulue !== (sens > 0 ? 1 : 0)) {
      this.octaveVoulue = sens > 0 ? 1 : 0;
      return true;
    }
    return this.monter(OCTAVE * sens);
  }
  /** Dès qu'on écrit, les rangées ne bougent plus : la prochaine note ne les déplacera pas sous la main. */
  private fixer(): void {
    const { grille: g } = this;
    const garde = this.bases[g.tranche];
    if (this.presente && g.genre === 'melodie' && garde?.v === null) garde.v = g.bas;
  }
  /** Montre les notes où est celle de ce pas. */
  private montrer(k: number): void {
    if (this.grille.genre !== 'melodie') return;
    for (let i = 0; i < 11; i++) {
      const { grille: g } = this;
      const hors = g.mesure(Math.floor(k / g.colonnes)).cellules.find((x) => x.quoi === 'note' && x.k === k)?.hors;
      if (hors === null || hors === undefined) return;
      if (!this.monter(hors === 'haut' ? OCTAVE : -OCTAVE)) return;
    }
  }

  /** Tient ce pas. La mesure regardée est la sienne, là où le motif se répète aussi. */
  tenir(k: number, r: number): void {
    const { grille: g } = this;
    const pas = pasDe(g.rang(k, r));
    this.demandee = null;
    this.l.tenir({ pas, rangee: r });
    this.l.regarder(Math.floor(k / g.colonnes));
    this.pageVoulue = Math.floor(pas / PAGE);
    if (g.genre === 'batterie') this.choisirLeFut(r);
  }
  /** La frappe qu'on touche est sur ce fût : c'est lui qu'on voit et qu'on règle (etat/futs.svelte.ts). */
  private choisirLeFut(fut: number): void {
    this.dernierFut = fut;
    futs.choisir(fut);
  }
  /** Choisit ces pas, et eux seuls ; on tient le dernier qu'on voit, pour ne pas changer de page. */
  choisirCeux(rangs: readonly number[]): void {
    const { grille: g } = this;
    const l = ranger(rangs);
    const dernier = l.findLast((i) => this.seVoit(i)) ?? l.at(-1);
    this.ensemble = { tranche: g.tranche, rangs: l };
    if (dernier === undefined) this.l.tenir(null);
    else this.tenirLeRang(dernier);
  }
  /** Ce rang est-il dans ce qu'on voit, lui ou sa redite ? */
  private seVoit(rang: number): boolean {
    const r = Math.floor(rang / PAS_A_L_ECRAN);
    return this.vue.colonnes.some((x) => this.grille.rang(x.k, r) === rang);
  }
  private tenirLeRang(rang: number): void {
    const { grille: g } = this;
    const pas = rang % PAS_A_L_ECRAN;
    const r = g.genre === 'batterie' ? Math.floor(rang / PAS_A_L_ECRAN) : this.rangeeDe(pas);
    // Ce qu'on regarde ne bouge que si le pas n'y est pas, ni lui ni sa redite.
    const vu = this.seVoit(rang);
    const { mesure } = this.l;
    this.demandee = null;
    this.l.tenir({ pas, rangee: r });
    if (g.genre === 'batterie') this.choisirLeFut(r);
    this.l.regarder(vu ? mesure : Math.floor(pas / g.colonnes));
  }
  toutChoisir(): void {
    const { grille: g } = this;
    this.choisirCeux(g.pas.flatMap((p, i) => (g.actif(p) && g.seJoue(i) ? [i] : [])));
  }

  // --- Changer les pas -------------------------------------------------------------------------------------

  /** Ce que ce geste fait des pas d'avant lui. */
  private changer(f: (avant: Motif) => Motif, geste: number, autres: readonly Operation[] = []): void {
    if (!this.presente) return;
    const o = versCela(this.a.piste, this.grille.pas, f(this.avant));
    const l = o === null ? autres : [...autres, o];
    const [une] = l;
    if (une === undefined) return;
    this.fixer();
    this.a.faire(l.length === 1 ? une : { op: 'ensemble', nom: 'pas', operations: l }, geste);
  }
  private commencer(): number {
    this.avant = this.grille.pas;
    return nouveauGeste();
  }
  private cellule({ r, c }: Case): Cellule | undefined {
    return this.vue.colonnes[c]?.cellules[r];
  }
  /** La note qui commence dans cette case. Un accord, une marche d'arpège : toute la colonne est la leur. */
  private noteIci(ou: Case): Cellule | undefined {
    const x = this.cellule(ou);
    if (x?.quoi === 'note') return x;
    const { genre } = this.grille;
    if (genre !== 'accords' && genre !== 'arpege') return undefined;
    return this.vue.colonnes[ou.c]?.cellules.find((y) => y.quoi === 'note');
  }

  // --- La souris -------------------------------------------------------------------------------------------

  prendre(t: Touche): void {
    const { grille: g, debut } = this;
    const x = this.cellule(t);
    if (x === undefined) return;
    this.lacherLeSon();
    this.enMain = true;
    const geste = this.commencer();
    const ici = { r: t.r, c: t.c };
    const commun = { geste, depart: ici, derniere: ici, bouge: false, auBord: false, velocite: 0 };
    if (t.maj === true) {
      // Un seul pas tenu n'est pas un choix : il ne suit pas ceux qu'on entoure.
      this.prise = { ...commun, quoi: 'entourer', k: debut + t.c, ceux: this.choisis.length > 1 ? this.choisis : [] };
      return;
    }
    /** Ceux qu'on a choisis avec cette note, ou elle seule. */
    const avecElle = (rang: number): readonly number[] => (this.choisis.includes(rang) ? this.choisis : [rang]);

    // Le bord droit d'une note : sa durée. Il est sur sa dernière case, sa tête ou sa suite.
    if (t.bord === true && t.option !== true && g.dure && x.quoi !== 'vide' && x.bout) {
      const ceux = avecElle(g.rang(x.k, x.r));
      this.tenir(x.k, x.r);
      this.prise = { ...commun, quoi: 'tirer', k: x.k, ceux };
      return;
    }
    const note = this.noteIci(t);
    if (note !== undefined) {
      const ceux = avecElle(g.rang(note.k, note.r));
      this.tenir(note.k, note.r);
      const velocite = g.valeur(g.pasA(note.k, note.r), 'velocite');
      const quoi = t.option === true ? 'forcer' : 'prendre';
      this.prise = { ...commun, quoi, k: note.k, velocite, auBord: note.hors !== null, ceux };
      this.entendre(note.k, note.r);
      return;
    }
    const k = debut + t.c;
    const velocite = t.option === true ? FORCES.doux : FORCES.fort;
    this.prise = { ...commun, quoi: t.option === true ? 'forcer' : 'peindre', k, velocite, bouge: true, ceux: [] };
    this.poserIci(k, t.r, geste, t.option === true ? velocite : undefined);
  }

  /** Pose une note. Sur la suite d'une autre, celle-ci s'arrête là : c'est elle qu'on a touchée. */
  private poserIci(k: number, r: number, geste: number, velocite?: number): void {
    const { grille: g } = this;
    const sous = this.cellule({ r, c: k - this.debut });
    this.changer((avant) => {
      let apres = this.enCours(avant);
      if (sous?.quoi === 'queue') apres = un.durer(g, apres, sous.k, k - sous.k);
      return un.poser(g, apres, k, r, velocite);
    }, geste);
    this.tenir(k, r);
    this.entendre(k, r, velocite);
  }
  /** Un trait part de ce qu'il a déjà posé, pas des pas d'avant lui. */
  private enCours(avant: Motif): Motif {
    return this.prise?.quoi === 'peindre' || this.prise?.quoi === 'gommer' ? this.grille.pas : avant;
  }

  glisser(t: Touche): void {
    const p = this.prise;
    if (p === null) return;
    const { grille: g, debut } = this;
    if (p.quoi === 'forcer') {
      const dy = t.dy ?? 0;
      if (dy === 0 && !p.bouge) return;
      this.prise = { ...p, bouge: true };
      const plus = (dy * 127) / COURSE_DE_LA_FORCE;
      if (p.ceux.length > 1) {
        this.changer((avant) => gestes.forcerCeux(g, avant, p.ceux, (v) => v + plus), p.geste);
        return;
      }
      const v = Math.min(Math.max(p.velocite + plus, 1), 127);
      const neuve = !g.actif(this.avant[g.rang(p.k, p.depart.r)] ?? PAS_VIDE);
      this.changer((avant) => {
        const base = neuve ? un.poser(g, avant, p.k, p.depart.r, v) : avant;
        return un.forcer(g, base, p.k, p.depart.r, v);
      }, p.geste);
      return;
    }
    if (t.r === p.derniere.r && t.c === p.derniere.c) return;
    const chemin = un.traverser(p.derniere, t);
    this.prise = { ...p, derniere: { r: t.r, c: t.c }, bouge: true };
    switch (p.quoi) {
      case 'peindre':
        for (const x of chemin) if (this.noteIci(x) === undefined) this.poserIci(debut + x.c, x.r, p.geste);
        break;
      case 'tirer': {
        const avantElle = g.duree(this.avant[g.rang(p.k, 0)] ?? PAS_VIDE);
        const duree = Math.max(debut + t.c - p.k + 1, 1);
        this.changer((avant) => gestes.durerCeux(g, avant, p.ceux, duree - avantElle), p.geste);
        break;
      }
      case 'prendre':
        // Partir d'une note qu'on chante la mène ailleurs ; de plusieurs pas choisis, aussi ; d'une frappe, d'un accord
        // ou d'une marche, gomme.
        if (g.chante || p.ceux.length > 1) {
          this.prise = { ...this.prise, quoi: 'mener' };
          this.menerA(t, p);
        } else {
          this.prise = { ...this.prise, quoi: 'gommer' };
          for (const x of [p.depart, ...chemin]) this.gommer(x, p.geste);
        }
        break;
      case 'gommer':
        for (const x of chemin) this.gommer(x, p.geste);
        break;
      case 'mener':
        this.menerA(t, p);
        break;
      case 'entourer':
        this.entourer(t, p);
    }
  }
  private gommer(ou: Case, geste: number): void {
    const x = this.noteIci(ou);
    if (x !== undefined) this.changer(() => un.retirer(this.grille, this.grille.pas, x.k, x.r), geste);
  }
  private menerA(t: Case, p: Prise): void {
    const { grille: g, debut } = this;
    if (p.ceux.length > 1) {
      const dk = gestes.bornerLePas(g, p.ceux, t.c - p.depart.c);
      const monte = gestes.bornerLaMontee(g, p.ceux, p.depart.r - t.r, dk);
      this.changer((avant) => gestes.menerCeux(g, avant, p.ceux, dk, monte), p.geste);
      const tenu = g.rang(p.k, p.depart.r);
      this.suivre(p.ceux, tenu, dk, monte);
      return;
    }
    const vers = Math.min(Math.max(p.k + t.c - p.depart.c, debut), debut + this.vue.colonnes.length - 1);
    const monte = p.depart.r - t.r;
    const r = p.auBord && monte !== 0 ? t.r : null;
    this.changer((avant) => un.mener(g, avant, p.k, vers, { monte, r }), p.geste);
    this.tenir(vers, t.r);
    this.entendre(vers, null);
  }
  /** Les pas choisis ont bougé : on les tient là où ils sont. */
  private suivre(ceux: readonly number[], tenu: number, dk: number, monte: number): void {
    const { grille: g } = this;
    const la = gestes.rangMene(g, tenu, dk, monte);
    this.ensemble = { tranche: g.tranche, rangs: ranger(ceux.map((i) => gestes.rangMene(g, i, dk, monte))) };
    this.tenirLeRang(la);
  }
  private entourer(t: Case, p: Prise): void {
    const { grille: g } = this;
    const q: Cadran = {
      r0: Math.min(t.r, p.depart.r),
      r1: Math.max(t.r, p.depart.r),
      c0: Math.min(t.c, p.depart.c),
      c1: Math.max(t.c, p.depart.c),
    };
    this.entourees = q;
    const pris = this.vue.colonnes
      .slice(q.c0, q.c1 + 1)
      .flatMap((col) => col.cellules.slice(q.r0, q.r1 + 1))
      .flatMap((x) => (x.quoi === 'note' ? [g.rang(x.k, x.r)] : []));
    const l = [...p.ceux.filter((i) => g.actif(g.pas[i] ?? PAS_VIDE)), ...pris];
    const { mesure } = this.l;
    this.choisirCeux(l);
    // On entoure sans changer de page.
    this.l.regarder(mesure);
  }

  /** La main se lève. « longtemps » : on a tenu la note, pour la régler ; elle reste. */
  lacher(longtemps = false): void {
    const p = this.prise;
    this.prise = null;
    this.enMain = false;
    this.entourees = null;
    this.lacherLeSon();
    if (p === null || p.bouge) return;
    const { grille: g } = this;
    if (p.quoi === 'entourer') {
      this.ajouter(p.depart);
      return;
    }
    if (p.quoi === 'forcer') {
      // Option-clic : la force d'après, de fort en moyen, de moyen en doux, puis fort.
      const v =
        p.velocite > (FORCES.fort + FORCES.moyen) / 2
          ? FORCES.moyen
          : p.velocite > (FORCES.moyen + FORCES.doux) / 2
            ? FORCES.doux
            : FORCES.fort;
      this.changer((avant) => gestes.forcerCeux(g, avant, p.ceux, () => v), p.geste);
      return;
    }
    if (p.quoi !== 'prendre' || longtemps) return;
    // Un clic sur l'un de plusieurs pas choisis ne garde que lui.
    if (p.ceux.length > 1) this.ensemble = null;
    // Au bord de la grille, un clic montre la note ; ailleurs, il la retire.
    else if (p.auBord) this.montrer(p.k);
    else this.changer((avant) => un.retirer(g, avant, p.k, p.depart.r), p.geste);
  }
  /** Maj-clic : ce pas s'ajoute à ceux qu'on a choisis, ou les quitte. Une case vide se choisit seule. */
  private ajouter(ou: Case): void {
    const { grille: g, choisis } = this;
    const x = this.noteIci(ou);
    if (x === undefined) {
      this.ensemble = null;
      this.tenir(this.debut + ou.c, ou.r);
      return;
    }
    const rang = g.rang(x.k, x.r);
    const notes = choisis.filter((i) => g.actif(g.pas[i] ?? PAS_VIDE));
    if (notes.length > 1 && notes.includes(rang)) this.choisirCeux(notes.filter((i) => i !== rang));
    else {
      this.ensemble = { tranche: g.tranche, rangs: ranger([...notes, rang]) };
      this.tenir(x.k, x.r);
    }
  }
  /** Choisit un pas, et lui seul, sans rien y changer. */
  choisir(ou: Case): void {
    const x = this.noteIci(ou);
    this.ensemble = null;
    this.tenir(x?.k ?? this.debut + ou.c, x?.r ?? ou.r);
  }
  /** Un clic qui ne vient pas de la souris (VoiceOver) : pose, ou retire. */
  basculer(ou: Case): void {
    const x = this.noteIci(ou);
    if (x !== undefined) this.changer((avant) => un.retirer(this.grille, avant, x.k, x.r), this.commencer());
    else this.poserIci(this.debut + ou.c, ou.r, this.commencer());
    this.eteindreBientot();
  }

  // --- La voie de la force ---------------------------------------------------------------------------------

  /** La force de la note qui commence dans cette colonne (à la batterie : la frappe du fût de la voie) ; null : rien. */
  forceDans(c: number): number | null {
    const { grille: g, vue: v } = this;
    const col = v.colonnes[c];
    if (col === undefined) return null;
    const p = g.pasA(col.k, this.fut);
    return g.actif(p) ? g.valeur(p, 'velocite') : null;
  }
  /** Commence un trait dans la voie ; rend son geste. */
  prendreLaForce(): number {
    this.enMain = true;
    this.ensemble = null;
    return this.commencer();
  }
  /** Le trait passe sur ces colonnes, à cette force ; null : celle d'une note neuve. */
  forcerLesColonnes(colonnes: readonly number[], velocite: number | null, geste: number): void {
    const { grille: g } = this;
    const l = colonnes.filter((c) => this.forceDans(c) !== null);
    const derniere = l.at(-1);
    if (derniere === undefined) return;
    const rangs = l.map((c) => g.rang(this.debut + c, this.fut));
    this.changer(() => gestes.forcerCeux(g, g.pas, rangs, () => velocite ?? FORCES.fort), geste);
    const k = this.debut + derniere;
    this.tenir(k, g.genre === 'batterie' ? this.fut : this.rangeeDe(k));
    if (velocite !== null) this.entendre(k, g.genre === 'batterie' ? this.fut : null, velocite);
  }

  // --- Le clavier ------------------------------------------------------------------------------------------

  private gesteTenu = 0;
  /** Une touche du Mac sur la grille ; rend vrai si elle y fait quelque chose. */
  touche(key: string, { maj = false, option = false, repetee = false } = {}): boolean {
    const { grille: g } = this;
    const t = this.tenue;
    const dc = { ArrowLeft: -1, ArrowRight: 1 }[key];
    const dr = { ArrowUp: -1, ArrowDown: 1 }[key];
    if (key === 'Escape') {
      if (this.l.pasTenu === null) return false;
      // D'abord les autres, puis celui qu'on tient.
      if (this.choisis.length > 1) this.ensemble = null;
      else this.l.tenir(null);
      return true;
    }
    if (dc === undefined && dr === undefined && !['Enter', 'Delete', 'Backspace'].includes(key)) return false;
    if (t === null) {
      this.tenir(this.debut, 0);
      return true;
    }
    if (!repetee || this.gesteTenu === 0) this.gesteTenu = nouveauGeste();
    const geste = this.gesteTenu;
    // D'un cran à chaque répétition : le geste part de là où il en est.
    this.avant = g.pas;
    const k = this.debut + t.c;
    const joue = t.quoi === 'note';
    if (dc !== undefined) {
      if (joue && maj && g.dure) this.changer((avant) => gestes.durerCeux(g, avant, this.choisis, dc), geste);
      else if (joue && option) this.pousser(dc, 0, geste);
      else this.voisin(k + dc, t.r);
    } else if (dr !== undefined) {
      if (joue && g.chante) this.pousser(0, -dr, geste);
      else if (g.genre === 'batterie' || g.chante) {
        this.tenir(k, Math.min(Math.max(t.r + dr, 0), this.vue.rangees - 1));
      }
    } else if (key === 'Enter') {
      if (!repetee) this.basculer(t);
    } else if (this.noteIci(t) !== undefined) {
      this.changer((avant) => gestes.retirerCeux(avant, this.choisis), geste);
    }
    return true;
  }
  /** Le pas d'à côté, dans la mesure d'à côté s'il le faut. */
  private voisin(k: number, r: number): void {
    if (k < 0 || k >= MESURES * this.grille.colonnes) return;
    this.tenir(k, r);
  }
  /** Déplace les pas choisis d'un cran. Une note déjà là ne s'efface pas au passage d'une touche. */
  private pousser(dk: number, monte: number, geste: number): void {
    const { grille: g, choisis, tenue } = this;
    if (tenue === null || gestes.bornerLePas(g, choisis, dk) !== dk) return;
    if (dk !== 0) {
      const vers = choisis.map((i) => gestes.rangMene(g, i, dk, 0));
      if (vers.some((i) => !choisis.includes(i) && g.actif(g.pas[i] ?? PAS_VIDE))) return;
    }
    const tenu = g.rang(tenue.k, tenue.r);
    this.changer((avant) => gestes.menerCeux(g, avant, choisis, dk, monte), geste);
    this.suivre(choisis, tenu, dk, monte);
    const la = this.l.pasTenu?.pas ?? 0;
    this.montrer(la);
    this.entendre(la, g.genre === 'batterie' ? (this.l.pasTenu?.rangee ?? 0) : null);
    this.eteindreBientot();
  }

  // --- Copier, couper, coller, dupliquer -------------------------------------------------------------------

  /** Copie les pas choisis, avec tout ce qu'ils portent ; faux : ils ne portent rien, ce qu'on avait copié reste. */
  copier(): boolean {
    const copies = gestes.copier(this.grille, this.choisis);
    if (copies !== null) this.copies = copies;
    return copies !== null;
  }
  couper(): void {
    if (!this.copier()) return;
    const { choisis } = this;
    const geste = this.commencer();
    this.changer((avant) => gestes.retirerCeux(avant, choisis), geste);
  }
  /** Colle au pas qu'on tient (au premier, s'il y en a plusieurs). Si l'on a demandé une autre mesure depuis, ou si l'on
   * ne tient rien, dans la mesure qu'on regarde, à la même place que dans la leur. Faux : rien n'a pu se coller. */
  coller(): boolean {
    const { copies, grille: g, choisis } = this;
    if (copies === null) return false;
    const ailleurs = this.demandee !== null && this.demandee.tenu === this.l.pasTenu;
    const ou =
      ailleurs || choisis.length === 0
        ? (this.l.mesure * g.colonnes + copies.debut) % g.bout
        : Math.min(...choisis.map((i) => i % PAS_A_L_ECRAN));
    return this.poserLesCopies(copies, ou);
  }
  private poserLesCopies(copies: gestes.Copies, ou: number): boolean {
    if (!this.presente) return false;
    const geste = this.commencer();
    const fait = gestes.coller(this.grille, this.avant, copies, ou, (p) => pourLaPiste(this.a.projet, this.a.piste, p));
    if (fait === null) return false;
    this.changer(() => fait.apres, geste);
    this.choisirCeux(fait.rangs);
    return true;
  }
  /** Redit les pas choisis après eux, et les choisit. Tout le motif choisi : il double. Ce qu'on a copié reste. */
  dupliquer(): boolean {
    const { grille: g, choisis, doublage } = this;
    const tout = gestes.ceuxQuiPortent(g);
    if (doublage?.quoi === 'motif' && tout.length > 1 && tout.every((i) => choisis.includes(i))) {
      const { longueur } = g;
      this.doubler();
      this.choisirCeux(tout.map((i) => (g.suitLeMotif(i) ? i + longueur : i)));
      return true;
    }
    const copies = gestes.copier(g, choisis);
    return copies !== null && this.poserLesCopies(copies, gestes.apresEux(g, choisis));
  }

  // --- Le motif --------------------------------------------------------------------------------------------

  /** Rien ne joue, rien n'est verrouillé : il n'y a rien à vider. */
  readonly vide = $derived.by(() => gestes.estVide(this.grille));
  vider(): void {
    const geste = this.commencer();
    this.l.tenir(null);
    this.changer((avant) => gestes.vider(avant), geste);
  }

  private longueur(valeur: number): Operation {
    return { op: 'regler', adresse: { tranche: this.a.piste, rang: 0, id: 'motif.longueur' }, valeur };
  }
  /** Le motif va jusqu'à cette mesure ; ce qu'il gagne redit ce qu'on y entendait. On la regarde. */
  ajouterUneMesure(mesure: number): void {
    const { grille: g } = this;
    const longueur = (mesure + 1) * g.colonnes;
    if (longueur <= g.longueur || longueur > PAS_A_L_ECRAN) return;
    const geste = this.commencer();
    this.changer((avant) => gestes.allonger(g, avant, longueur), geste, [this.longueur(longueur)]);
    this.l.tenir(null);
    this.regarder(mesure);
  }
  /** Le motif perd sa dernière mesure ; ses pas dorment, une mesure ajoutée les remplacera. */
  retirerUneMesure(): void {
    const { grille: g } = this;
    if (g.mesures < 2) return;
    const geste = this.commencer();
    this.changer((avant) => avant, geste, [this.longueur((g.mesures - 1) * g.colonnes)]);
    this.l.tenir(null);
    this.regarder(Math.min(this.l.mesure, g.mesures - 2));
  }

  /** Recopie le motif à sa suite, et montre la copie ; sans la place, la mesure regardée dans la suivante. */
  doubler(): void {
    const { grille: g, doublage: d } = this;
    if (d === null) return;
    const { mesure } = this.l;
    const geste = this.commencer();
    const autres = d.quoi === 'motif' ? [this.longueur(d.longueur)] : [];
    this.changer((avant) => un.doubler(g, avant, mesure), geste, autres);
    this.l.tenir(null);
    const vers = d.quoi === 'mesure' ? d.vers : mesure + g.longueur / g.colonnes;
    if (Number.isInteger(vers) && vers < MESURES) this.regarder(vers);
  }

  /** Aucune note ne joue : la grille propose de quoi partir (Invite.svelte). */
  readonly sansNote = $derived.by(() => this.presente && gestes.sansNote(this.grille));
  /** Les idées qu'on montre alors : celles qui suivent la dernière qu'« Idées » a écrite. En écrire une d'ici ne fait
   * pas avancer le rang : après l'annulation, on retrouve les mêmes. */
  readonly propositions = $derived.by(() =>
    this.sansNote ? proposees(this.grille, this.idees[this.a.piste]?.v ?? 0) : [],
  );
  ecrireIdee(operation: Operation): void {
    if (!this.presente) return;
    this.fixer();
    this.l.tenir(null);
    this.a.faire(operation, nouveauGeste());
  }

  /** Une idée pour la piste, à la place de son motif ; la fois d'après, une autre. */
  proposer(): void {
    const { grille: g } = this;
    const rang = this.idees[g.tranche];
    if (rang === undefined || !this.presente) return;
    this.fixer();
    this.l.tenir(null);
    // Une idée que la piste joue déjà n'en serait pas une : la suivante.
    const joue = JSON.stringify(this.a.projet.pistes[g.tranche]);
    let [n, o] = [rang.v, idee(g, rang.v)];
    if (JSON.stringify(appliquer(this.a.projet, o).projet.pistes[g.tranche]) === joue) o = idee(g, ++n);
    this.a.faire(o, nouveauGeste());
    rang.v = n + 1;
  }

  // --- Les fûts --------------------------------------------------------------------------------------------

  /** Le jeu d'un fût du kit qu'on écrit : ceux des autres kits n'en savent rien. */
  private futDit(id: 'fut_jeu.muet' | 'fut_jeu.solo', rang: number): boolean {
    return this.a.valeur({ tranche: this.a.piste, rang, id }) !== 0;
  }
  private basculerLeFut(id: 'fut_jeu.muet' | 'fut_jeu.solo', rang: number): void {
    if (this.grille.genre !== 'batterie' || !this.presente) return;
    this.a.regler({ tranche: this.a.piste, rang, id }, this.futDit(id, rang) ? 0 : 1);
  }
  estCoupe(fut: number): boolean {
    return this.grille.genre === 'batterie' && this.futDit('fut_jeu.muet', fut);
  }
  /** Les rangées éteintes : un fût coupé, ou tu par un autre qu'on écoute seul. */
  readonly eteintes = $derived.by((): readonly boolean[] => {
    if (this.grille.genre !== 'batterie') return [];
    const seuls =
      this.grille.projet.pistes[this.grille.tranche]?.futs.map((_, f) => this.futDit('fut_jeu.solo', f)) ?? [];
    const un = seuls.includes(true);
    return seuls.map((seul, f) => (un ? !seul : this.futDit('fut_jeu.muet', f)));
  });
  couperLeFut(fut: number): void {
    this.basculerLeFut('fut_jeu.muet', fut);
  }
  isolerLeFut(fut: number): void {
    this.basculerLeFut('fut_jeu.solo', fut);
  }

  // --- Entendre --------------------------------------------------------------------------------------------

  /** Fait entendre ce pas, à l'arrêt : en lecture, la boucle le joue à son tour. */
  private entendre(k: number, r: number | null, velocite?: number): void {
    if (this.a.joue) return;
    const { grille: g } = this;
    const p = g.pasA(k, r ?? 0);
    const v = velocite ?? (g.actif(p) ? g.valeur(p, 'velocite') : FORCES.fort);
    if (g.genre === 'batterie') {
      this.lacherLeSon();
      this.frappe = r ?? 0;
      this.ecarter(this.frappe);
      this.a.jeu.frapper(g.tranche, this.frappe, v);
      return;
    }
    const notes = r === null || !g.chante || g.actif(p) ? g.partition.notes(k).notes : g.notesA(k, r);
    const pas = g.partition.sens === SENS.hasard ? notes.slice(0, 1) : notes;
    if (this.sonnent.length === pas.length && this.sonnent.every((n, i) => n === pas[i])) return;
    this.lacherLeSon();
    this.sonnent = [...pas];
    for (const n of pas) {
      this.ecarter(n);
      this.a.jeu.jouer(g.tranche, n, v);
    }
  }
  /** Ce qu'on fait entendre n'est pas joué pour de bon : si la lecture part aussitôt, ● ne le garde pas. */
  private ecarter(note: number): void {
    if (this.a.magasin.pret) this.a.prises.ecarter(this.grille.tranche, note);
  }
  private eteindreBientot(): void {
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.lacherLeSon(), APERCU);
  }
  lacherLeSon(): void {
    clearTimeout(this.minuterie);
    for (const n of this.sonnent) this.a.jeu.relacher(n);
    this.sonnent = [];
    if (this.frappe !== null) this.a.jeu.lever(this.frappe);
    this.frappe = null;
  }
}

/** Celle de l'écran. */
export const ecriture = new Ecriture(atelier, lieux, modes);
