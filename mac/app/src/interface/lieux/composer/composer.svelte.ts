// Composer : ce que montre la grille de la piste choisie, et tout ce qu'on y fait. Un clic pose ou retire, glisser
// peint, Option règle la force, tirer un bord allonge ; les flèches, Entrée, Suppr. Un geste, une annulation. Sans
// écran : Grille.svelte lui dit sur quelle case est la main, essais/unitaires/composer.test.ts aussi.
//
// Un geste (un numéro de nouveauGeste) se calcule toujours depuis les pas d'avant lui : une note qu'on traîne
// par-dessus d'autres ne les remplace que là où on la lâche.
import { NOMBRES, type IdReglage } from '../../../gen/registre';
import { appliquer, PAS_VIDE, type Json, type Operation, type Projet } from '../../../modele';
import { nouveauGeste } from '../../composants/gestes';
import { versCela, type Motif } from '../../ecrans/pas/motifs';
import { SENS } from '../../ecrans/pas/partition';
import { atelier, type Atelier } from '../../etat/atelier.svelte';
import { Garde } from '../../etat/garder';
import { lieux, MESURES, type Lieux } from '../../etat/lieux.svelte';
import { FORCES } from '../../fenetre/force';
import * as gestes from './gestes';
import { GrilleDePiste, grilleDe, HUIT, partager, type Case, type Cellule, type MesureDeGrille } from './grille';
import { idee } from './idees';

/** Ce que la main touche : une case ; près du bord droit de sa note ; avec Option ; plus haut ou plus bas que l'appui,
 * en pixels (la force). */
export interface Touche extends Case {
  readonly bord?: boolean;
  readonly option?: boolean;
  readonly dy?: number;
}
/** Un geste en cours. */
interface Prise {
  readonly quoi: 'peindre' | 'gommer' | 'prendre' | 'mener' | 'tirer' | 'forcer';
  readonly geste: number;
  readonly depart: Case;
  /** Le pas de la note qu'on tient. */
  readonly k: number;
  readonly derniere: Case;
  readonly bouge: boolean;
  readonly velocite: number;
  /** La note tenue est au bord de la grille : elle va là où est la main. */
  readonly auBord: boolean;
}

/** Les pixels qui mènent la force d'un bout à l'autre. */
const COURSE_DE_LA_FORCE = 120;
/** Ce que dure une note qu'on fait entendre au clavier, en ms. */
const APERCU = 220;
const unEchelon = (v: Json): v is number | null =>
  v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 74);
const unRang = (v: Json): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

export class Composer {
  /** La moitié de la mesure que montrent les pads de l'APC (0 : les pas 1 à 8 ; 1 : 9 à 16). S71 l'écrit. */
  moitie = $state(0);
  /** On a la main sur la grille. */
  enMain = $state(false);

  // Gardés avec le projet : les huit notes que montre la Mélodie, et le rang de la prochaine idée.
  private readonly bases = Array.from(
    { length: NOMBRES.pistes_ds },
    (_, t) => new Garde<number | null>(`composer.bas.${t}`, null, unEchelon),
  );
  private readonly rangs = Array.from(
    { length: NOMBRES.pistes_ds },
    (_, t) => new Garde<number>(`composer.idee.${t}`, 0, unRang),
  );

  readonly grille = $derived.by(() => new GrilleDePiste(this.a.projet, this.a.piste, this.basDe(this.a.piste)));
  /** La mesure qu'on regarde. Ce qui n'y a pas changé reste le même objet : une frappe ne redessine que son pad. */
  readonly mesure = $derived.by(() => (this.vue = partager(this.vue, this.grille.mesure(this.l.mesure))));
  /** Le premier pas de la mesure qu'on regarde. */
  readonly debut = $derived.by(() => this.l.mesure * this.grille.colonnes);

  /** La case tenue dans la mesure qu'on regarde : là où est sa note, si le pas en a une. */
  readonly tenue = $derived.by((): Cellule | null => {
    const t = this.l.pasTenu;
    if (t === null) return null;
    const { grille: g, mesure: m, debut } = this;
    const c = Array.from({ length: g.colonnes }, (_, i) => i).find((i) => g.partition.rang(debut + i) === t.pas);
    if (c === undefined) return null;
    const joue = g.genre !== 'batterie' && (g.actif(g.pasA(debut + c, 0)) || !g.chante);
    const r = joue ? g.rangeeDuPas(debut + c, m.rangees.length) : t.rangee;
    return m.cellules[Math.min(r, m.rangees.length - 1) * g.colonnes + c] ?? null;
  });
  /** Le pas tenu joue : le panneau a de quoi régler. */
  readonly regle = $derived.by(() => this.tenue?.quoi === 'note' && this.tenue.k === this.debut + this.tenue.c);
  /** Les noms des rangées : ceux de l'accord du pas tenu, sinon du début de la mesure. */
  readonly noms = $derived.by(() => {
    const { grille: g, mesure: m, tenue } = this;
    if (tenue === null || m.accords.length < 2) return m.rangees;
    return g.rangees((this.debut + tenue.c) * g.partition.d, m.rangees.length);
  });
  readonly doublage = $derived.by(() => gestes.doublage(this.grille, this.l.mesure));

  private vue: MesureDeGrille | null = null;
  private prise: Prise | null = null;
  private avant: Motif = [];
  private sonnent: readonly number[] = [];
  private frappe: number | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly a: Atelier,
    private readonly l: Lieux,
  ) {}

  // --- Ce qu'on regarde ------------------------------------------------------------------------------------

  /** L'échelon de la gamme d'où part la grille de cette piste ; null : on ne l'a pas encore choisi. */
  basDe(tranche: number): number | null {
    return this.bases[tranche]?.v ?? null;
  }
  /** La grille d'une piste pour les contrôleurs, avec les rangées que montre l'écran. */
  grilleDe(projet: Projet, tranche: number): ReturnType<typeof grilleDe> {
    return grilleDe(projet, tranche, this.basDe(tranche));
  }
  /** Une octave plus haut (1) ou plus bas (−1) ; sans objet ailleurs qu'à la Mélodie. Rend faux si rien n'a bougé. */
  changerOctave(sens: 1 | -1, tranche = this.a.piste): boolean {
    const g = tranche === this.a.piste ? this.grille : new GrilleDePiste(this.a.projet, tranche, this.basDe(tranche));
    return g.genre === 'melodie' && this.partirDe(tranche, g.bas + 7 * sens);
  }
  private partirDe(tranche: number, bas: number): boolean {
    const garde = this.bases[tranche];
    // Toutes les notes montrées existent : de 0 à 127.
    if (garde === undefined || bas < 7 || bas + HUIT - 1 > 73) return false;
    garde.v = bas;
    return true;
  }
  /** Dès qu'on écrit, les rangées ne bougent plus : la prochaine note ne les déplacera pas sous la main. */
  private fixer(): void {
    const { grille: g } = this;
    if (g.genre === 'melodie' && this.basDe(g.tranche) === null) this.partirDe(g.tranche, g.bas);
  }
  /** Montre les huit notes où est celle de ce pas. */
  private montrer(k: number): void {
    const { grille: g } = this;
    if (g.genre !== 'melodie') return;
    for (let i = 0; i < 11; i++) {
      const hors = this.grille
        .mesure(Math.floor(k / g.colonnes))
        .cellules.find((x) => x.quoi === 'note' && x.k === k)?.hors;
      if (hors === null || hors === undefined) return;
      if (!this.changerOctave(hors === 'haut' ? 1 : -1)) return;
    }
  }

  /** Tient ce pas. La mesure regardée reste la même, là où le motif se répète aussi. */
  tenir(k: number, r: number): void {
    const { mesure } = this.l;
    this.l.tenir({ pas: this.grille.partition.rang(k), rangee: r });
    this.l.regarder(mesure);
  }

  // --- Changer les pas -------------------------------------------------------------------------------------

  /** Ce que ce geste fait des pas d'avant lui. */
  private changer(f: (avant: Motif) => Motif, geste: number, autres: readonly Operation[] = []): void {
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
    return this.mesure.cellules[r * this.grille.colonnes + c];
  }
  /** La note qui commence dans cette case. Un accord, une marche d'arpège : toute la colonne est la leur. */
  private noteIci(ou: Case): Cellule | undefined {
    const x = this.cellule(ou);
    if (x?.quoi === 'note') return x;
    const { grille: g } = this;
    if (g.genre !== 'accords' && g.genre !== 'arpege') return undefined;
    return this.mesure.cellules.find((y) => y.c === ou.c && y.quoi === 'note');
  }

  // --- La souris -------------------------------------------------------------------------------------------

  prendre(t: Touche): void {
    const { grille: g, debut } = this;
    const x = this.cellule(t);
    if (x === undefined) return;
    this.lacherLeSon();
    this.enMain = true;
    const geste = this.commencer();
    const note = this.noteIci(t);
    const commun = { geste, depart: { r: t.r, c: t.c }, derniere: { r: t.r, c: t.c }, bouge: false, auBord: false };

    // Le bord droit d'une note : sa durée. Il est sur sa dernière case, sa tête ou sa suite.
    if (t.bord === true && t.option !== true && g.dure && x.quoi !== 'vide' && x.bout) {
      this.tenir(x.k, x.r);
      this.prise = { ...commun, quoi: 'tirer', k: x.k, velocite: 0 };
      return;
    }
    if (note !== undefined) {
      this.tenir(note.k, note.r);
      const velocite = g.valeur(g.pasA(note.k, note.r), 'velocite');
      const quoi = t.option === true ? 'forcer' : 'prendre';
      this.prise = { ...commun, quoi, k: note.k, velocite, auBord: note.hors !== null };
      this.entendre(note.k, note.r);
      return;
    }
    const k = debut + t.c;
    const velocite = t.option === true ? FORCES.doux : FORCES.fort;
    this.prise = { ...commun, quoi: t.option === true ? 'forcer' : 'peindre', k, velocite, bouge: true };
    this.poserIci(k, t.r, geste, t.option === true ? velocite : undefined);
  }

  /** Pose une note. Sur la suite d'une autre, celle-ci s'arrête là : c'est elle qu'on a touchée. */
  private poserIci(k: number, r: number, geste: number, velocite?: number): void {
    const { grille: g } = this;
    const sous = this.cellule({ r, c: k - this.debut });
    this.changer((avant) => {
      let apres = this.enCours(avant);
      if (sous?.quoi === 'queue') apres = gestes.durer(g, apres, sous.k, k - sous.k);
      return gestes.poser(g, apres, k, r, velocite);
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
      const v = Math.min(Math.max(p.velocite + (dy * 127) / COURSE_DE_LA_FORCE, 1), 127);
      const neuve = !g.actif(this.avant[g.rang(p.k, p.depart.r)] ?? PAS_VIDE);
      this.changer((avant) => {
        const base = neuve ? gestes.poser(g, avant, p.k, p.depart.r, v) : avant;
        return gestes.forcer(g, base, p.k, p.depart.r, v);
      }, p.geste);
      return;
    }
    if (t.r === p.derniere.r && t.c === p.derniere.c) return;
    const chemin = gestes.traverser(p.derniere, t);
    this.prise = { ...p, derniere: { r: t.r, c: t.c }, bouge: true };
    switch (p.quoi) {
      case 'peindre':
        for (const x of chemin) if (this.noteIci(x) === undefined) this.poserIci(debut + x.c, x.r, p.geste);
        break;
      case 'tirer':
        this.changer((avant) => gestes.durer(g, avant, p.k, Math.max(debut + t.c - p.k + 1, 1)), p.geste);
        break;
      case 'prendre':
        // Partir d'une note qu'on chante la mène ailleurs ; d'une frappe, d'un accord ou d'une marche, gomme.
        this.prise = { ...this.prise, quoi: g.chante ? 'mener' : 'gommer' };
        if (g.chante) this.menerA(t, p);
        else for (const x of [p.depart, ...chemin]) this.gommer(x, p.geste);
        break;
      case 'gommer':
        for (const x of chemin) this.gommer(x, p.geste);
        break;
      case 'mener':
        this.menerA(t, p);
    }
  }
  private gommer(ou: Case, geste: number): void {
    const x = this.noteIci(ou);
    if (x !== undefined) this.changer(() => gestes.retirer(this.grille, this.grille.pas, x.k, x.r), geste);
  }
  private menerA(t: Case, p: Prise): void {
    const { grille: g, debut } = this;
    const vers = Math.min(Math.max(p.k + t.c - p.depart.c, debut), debut + g.colonnes - 1);
    const monte = p.depart.r - t.r;
    const r = p.auBord && monte !== 0 ? t.r : null;
    this.changer((avant) => gestes.mener(g, avant, p.k, vers, { monte, r }), p.geste);
    this.tenir(vers, t.r);
    this.entendre(vers, null);
  }

  /** La main se lève. « longtemps » : on a tenu la note, pour la régler ; elle reste. */
  lacher(longtemps = false): void {
    const p = this.prise;
    this.prise = null;
    this.enMain = false;
    this.lacherLeSon();
    if (p === null || p.bouge) return;
    const { grille: g } = this;
    if (p.quoi === 'forcer') {
      // Option-clic : la force d'après, de fort en moyen, de moyen en doux, puis fort.
      const v =
        p.velocite > (FORCES.fort + FORCES.moyen) / 2
          ? FORCES.moyen
          : p.velocite > (FORCES.moyen + FORCES.doux) / 2
            ? FORCES.doux
            : FORCES.fort;
      this.changer((avant) => gestes.forcer(g, avant, p.k, this.tenue?.r ?? p.depart.r, v), p.geste);
      return;
    }
    if (p.quoi !== 'prendre' || longtemps) return;
    // Au bord de la grille, un clic montre la note ; ailleurs, il la retire.
    if (p.auBord) this.montrer(p.k);
    else this.changer((avant) => gestes.retirer(g, avant, p.k, p.depart.r), p.geste);
  }
  /** Choisit un pas sans rien y changer. */
  choisir(ou: Case): void {
    const x = this.noteIci(ou);
    this.tenir(x?.k ?? this.debut + ou.c, x?.r ?? ou.r);
  }
  /** Un clic qui ne vient pas de la souris (VoiceOver) : pose, ou retire. */
  basculer(ou: Case): void {
    const x = this.noteIci(ou);
    if (x !== undefined) this.changer((avant) => gestes.retirer(this.grille, avant, x.k, x.r), this.commencer());
    else this.poserIci(this.debut + ou.c, ou.r, this.commencer());
    this.eteindreBientot();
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
      this.l.tenir(null);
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
    if (dc !== undefined) {
      if (this.regle && maj && g.dure) {
        this.changer((avant) => gestes.durer(g, avant, k, Math.max(g.duree(g.pasA(k, 0)) + dc, 1)), geste);
      } else if (this.regle && option && g.chante) this.pousser(k, dc, 0, geste);
      else this.voisin(k + dc, t.r);
    } else if (dr !== undefined) {
      if (this.regle && g.chante) this.pousser(k, 0, -dr, geste);
      else if (g.genre === 'batterie' || g.chante) {
        this.tenir(k, Math.min(Math.max(t.r + dr, 0), this.mesure.rangees.length - 1));
      }
    } else if (key === 'Enter') {
      if (!repetee) this.basculer(t);
    } else if (this.noteIci(t) !== undefined) {
      this.changer((avant) => gestes.retirer(g, avant, k, t.r), geste);
    }
    return true;
  }
  /** Le pas d'à côté, dans la mesure d'à côté s'il le faut. */
  private voisin(k: number, r: number): void {
    const { colonnes } = this.grille;
    if (k < 0 || k >= MESURES * colonnes) return;
    this.l.regarder(Math.floor(k / colonnes));
    this.tenir(k, r);
  }
  private pousser(k: number, dc: number, monte: number, geste: number): void {
    const { grille: g } = this;
    const vers = k + dc;
    if (vers < 0 || vers >= MESURES * g.colonnes) return;
    // Une note déjà là ne s'efface pas au passage d'une touche.
    if (dc !== 0 && g.actif(g.pasA(vers, 0))) return;
    this.changer((avant) => gestes.mener(g, avant, k, vers, { monte }), geste);
    this.l.regarder(Math.floor(vers / g.colonnes));
    this.tenir(vers, this.tenue?.r ?? 0);
    this.montrer(vers);
    this.entendre(vers, null);
    this.eteindreBientot();
  }

  // --- Le pas tenu, le motif -------------------------------------------------------------------------------

  /** Règle le pas tenu. */
  readonly reglerLePas = (id: IdReglage, valeur: number, geste = nouveauGeste()): void => {
    const t = this.tenue;
    if (t === null || !this.regle) return;
    this.fixer();
    this.a.regler({ tranche: this.a.piste, rang: this.grille.rang(t.k, t.r), id }, valeur, geste);
  };
  readonly reglerLeMotif = (id: IdReglage, valeur: number, geste = nouveauGeste()): void => {
    this.fixer();
    this.a.regler({ tranche: this.a.piste, rang: 0, id }, valeur, geste);
  };
  valeurDuMotif(id: IdReglage): number {
    return this.a.valeur({ tranche: this.a.piste, rang: 0, id });
  }

  effacerLaMesure(): void {
    const geste = this.commencer();
    this.changer((avant) => gestes.effacerMesure(this.grille, avant, this.l.mesure), geste);
  }

  /** Recopie le motif à sa suite, et montre la copie ; sans la place, la mesure regardée dans la suivante. */
  doubler(): void {
    const { grille: g, doublage: d } = this;
    if (d === null) return;
    const { mesure } = this.l;
    const geste = this.commencer();
    const longueur: Operation[] =
      d.quoi === 'motif'
        ? [{ op: 'regler', adresse: { tranche: g.tranche, rang: 0, id: 'motif.longueur' }, valeur: d.longueur }]
        : [];
    this.changer((avant) => gestes.doubler(g, avant, mesure), geste, longueur);
    this.l.tenir(null);
    const vers = d.quoi === 'mesure' ? d.vers : mesure + g.longueur / g.colonnes;
    if (Number.isInteger(vers) && vers < MESURES) this.l.regarder(vers);
  }

  /** Une idée pour la piste, à la place de son motif ; la fois d'après, une autre. */
  proposer(): void {
    const { grille: g } = this;
    const rang = this.rangs[g.tranche];
    if (rang === undefined) return;
    this.fixer();
    this.l.tenir(null);
    // Une idée que la piste joue déjà n'en serait pas une : la suivante.
    const joue = JSON.stringify(this.a.projet.pistes[g.tranche]);
    let [n, o] = [rang.v, idee(g, rang.v)];
    if (JSON.stringify(appliquer(this.a.projet, o).projet.pistes[g.tranche]) === joue) o = idee(g, ++n);
    this.a.faire(o, nouveauGeste());
    rang.v = n + 1;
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

/** Celui de l'écran. */
export const composer = new Composer(atelier, lieux);
