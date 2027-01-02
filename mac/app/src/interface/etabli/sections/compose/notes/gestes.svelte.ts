// La grille de l'établi : ce qu'elle montre du motif de la piste choisie, et ce qu'un doigt y fait. Sans écran :
// Grille.svelte la dessine et lui dit où est le doigt. Les gestes sont ceux de la maquette
// (outils/maquettes_etabli/page.js, « air ») ; ce qu'ils écrivent passe par les lois de la grille du Mac
// (modes/zones/grille/lois/gestes.ts), qui gardent d'un pas ce qu'on ne voit pas ici : ses verrous, sa chance, son avance.
//
//   toucher une ligne vide    pose une note ; sans lever le doigt : à droite, elle s'allonge ; plus haut, plus bas, elle suit
//   toucher une note          l'ôte ; la tirer la déplace, tirer son bout droit la raccourcit ou l'allonge
//   tenir une note            la choisit (THIS NOTE)
//   sur un kit                toucher pose un coup ou l'ôte ; tirer vers le haut le rend plus fort
//
// Un geste part toujours des pas d'avant lui, et ne vaut qu'une annulation.
import { oreille, PAS_VIDE, type Operation, type Pas, type Projet } from '../../../../../modele';
import { nouveauGeste } from '../../../../composants/gestes';
import { FORCES } from '../../../../ecrans/morceau/force';
import { lecture, type Lecture } from '../../../../ecrans/morceau/lecture.svelte';
import { versCela, type Motif } from '../../../../ecrans/pas/motifs';
import { SENS } from '../../../../ecrans/pas/partition';
import { atelier, type Atelier } from '../../../../etat/atelier.svelte';
import { futs } from '../../../../etat/futs.svelte';
import { ouSuite, sousSesAccords } from '../../../../etat/suite.svelte';
import * as un from '../../../../modes/zones/grille/lois/gestes';
import type { Geste } from '../../../ecrans/doigt';
import { caseEn, type Mesures } from '../../../ecrans/grille';
import { jouee } from '../../../../bras/pas/jouee';
import { enAttente, type EnAttente } from '../attente.svelte';
import {
  etendueDe,
  futDe,
  GrilleDeNotes,
  noteSous,
  type NoteVue,
  pageDe,
  pasParPage,
  reunir,
  voir,
  type Etendue,
  type Page,
  type Vue,
} from './lignes';

import { detourner, placeDe, tourner } from './tour';
import { PAS_A_L_ECRAN } from '../../../../etendue';

/** Tenir une note aussi longtemps la choisit, en millisecondes. */
export const TENIR = 420;
/** Un cran de force d'un coup, en points de l'écran ; il y en a neuf, « fort » est le dernier. */
const PAR_CRAN = 14;
const CRANS = 9;

const borne = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** Un geste en cours : ce qu'on avait avant lui. */
interface Prise {
  readonly geste: number;
  readonly grille: GrilleDeNotes;
  readonly page: Page;
  readonly avant: Motif;
  /** Ce que l'app proposait déjà : on retouche la proposition, le morceau reste comme il est. */
  readonly proposee: Operation | null;
  /** La variation d'où partait la phrase : elle ne change pas sous le doigt. */
  readonly variation: number;
}

/** La phrase d'une mélodie, note par note : ce qui change ailleurs (sa chance, sa force) n'y est pas. */
function signeDe(g: GrilleDeNotes): string {
  const l = g.pas.slice(0, g.longueur).map((p, k) => (g.actif(p) ? (g.partition.notes(k).notes[0] ?? '') : ''));
  return l.join();
}

/** Mène une note ailleurs. Un pas sans note, mais qui porte des verrous, les garde sous celle qui arrive. */
function mener(g: GrilleDeNotes, avant: Motif, de: number, vers: number, monte: number): Motif {
  const apres = un.mener(g, avant, de, vers, { monte });
  const [note, verrous] = [apres[vers], avant[vers]?.verrous ?? {}];
  if (de === vers || note === undefined || Object.keys(verrous).length === 0) return apres;
  return apres.map((p, i) => (i === vers ? { ...note, verrous: { ...verrous, ...note.verrous } } : p));
}

export class LaGrille {
  /** Une grille large (700 points et plus) montre deux mesures. */
  large = $state(false);
  /** Les lignes d'une mélodie ne bougent pas sous le doigt : l'étendue du geste, puis celle qu'il laisse, tant que rien
   * d'autre ne change la phrase. « signe » : la phrase qu'elle montrait. */
  private etendue = $state.raw<{ readonly tranche: number; readonly signe: string; readonly e: Etendue } | null>(null);
  private prise = $state.raw<Prise | null>(null);
  /** La page qu'on a demandée ; en lecture, elle reste jusqu'à ce que la lecture y passe. */
  private voulue = $state(0);
  private retenue = $state(false);
  /** La note qu'on a choisie en la tenant. */
  private choisie = $state.raw<{ readonly tranche: number; readonly rang: number } | null>(null);
  /** La ligne où est le doigt ; −1 : aucune. */
  vif = $state(-1);

  private sonnent: readonly number[] = [];
  private frappe: number | null = null;

  constructor(
    private readonly a: Atelier,
    private readonly l: Pick<Lecture, 'position' | 'joue'>,
    private readonly attente: EnAttente,
    /** Celle que joue cette piste, de 0 à 3 : la grille montre la phrase qui en part. */
    private readonly joueeDe: (tranche: number) => number = () => 0,
  ) {}

  // --- Ce qu'elle montre ------------------------------------------------------------------------------------

  readonly variation = $derived.by((): number => this.prise?.variation ?? this.joueeDe(this.a.piste));
  private enPhrase(p: Projet): Projet {
    return tourner(sousSesAccords(p), this.a.piste, this.variation);
  }
  private detourner(o: Operation): Operation {
    return detourner(o, this.a.piste, this.variation);
  }
  /** Le morceau tel qu'il est écrit, la piste lue comme elle se joue : sur lui se calcule ce qu'on propose. */
  readonly phrase = $derived.by((): Projet => this.enPhrase(this.a.projet));
  /** Le même, avec toutes ses suites à leur place : ce qu'on a joué dans une autre section que celle qu'on entend s'y lit encore. */
  readonly phraseEcrite = $derived.by((): Projet => tourner(this.a.projet, this.a.piste, this.variation));
  /** Le morceau, ou ce que l'app en propose. */
  readonly projet = $derived.by((): Projet => this.enPhrase(this.a.essai ?? this.a.projet));
  readonly presente = $derived.by(() => this.projet.pistes[this.a.piste] !== undefined);
  /** Ce que l'app glisse d'elle-même ; rien tant qu'on écoute autre chose. */
  readonly suggestion = $derived.by(() =>
    this.a.essai === null ? oreille.suggestion(this.phrase, this.a.piste) : null,
  );
  /** Les notes de la suggestion qui se voient sur ce motif : une réponse le double, elles sont plus loin. */
  readonly pointilles = $derived.by(() => {
    const s = this.suggestion;
    return s === null || s.longueur > this.ecrite.longueur ? [] : s.notes;
  });
  /** Le motif tel qu'il est écrit, sans ce qu'on en propose. */
  private readonly ecrite = $derived.by(() => new GrilleDeNotes(this.phrase, this.a.piste, null));

  private readonly naturelle = $derived.by((): Etendue | null =>
    etendueDe(
      this.projet,
      this.a.piste,
      this.pointilles.flatMap((n) => (n.note === null ? [] : [n.note])),
    ),
  );
  /** La phrase, à la hauteur près de chaque note : ce qui n'y touche pas (sa chance) ne bouge pas les lignes. */
  private readonly signe = $derived.by(() => signeDe(new GrilleDeNotes(this.projet, this.a.piste, null)));
  readonly grille = $derived.by((): GrilleDeNotes => {
    if (this.prise !== null) return new GrilleDeNotes(this.projet, this.a.piste, this.prise.grille.etendue);
    const [n, g] = [this.naturelle, this.etendue];
    const garde = n !== null && g?.tranche === this.a.piste && g.signe === this.signe;
    return new GrilleDeNotes(this.projet, this.a.piste, garde ? reunir(g.e, n) : n);
  });

  /** Le pas du motif où est la lecture ; −1 : à l'arrêt. */
  readonly pasLu = $derived.by(() => {
    const p = this.l.position;
    if (!this.l.joue || p === null || this.a.ecoute !== null) return -1;
    return this.pasA(p.pas_morceau) % this.grille.bout;
  });
  /** « pas » : des doubles croches depuis le début du morceau ; en pas de cette piste, depuis le début de son motif (ou de la
   * section, quand elles repartent). */
  pasA(pas: number): number {
    return Math.floor(Math.max(pas * 6 - ouSuite().motifs, 0) / this.grille.partition.d);
  }
  /** Le tour du motif qu'on entend : sous un autre accord, l'arpège et l'accord ne sont plus les mêmes. */
  private readonly tour = $derived.by(() => {
    const { position } = this.l;
    const { longueur } = this.grille;
    return this.pasLu < 0 || position === null ? 0 : Math.floor(this.pasA(position.pas_morceau) / longueur) * longueur;
  });
  readonly page = $derived.by((): Page => {
    if (this.prise !== null) return this.prise.page;
    const voulue = pageDe(this.grille, this.voulue, this.large);
    if (this.pasLu < 0 || this.retenue) return voulue;
    return pageDe(this.grille, this.pageDuPas(this.pasLu), this.large);
  });
  readonly vue = $derived.by((): Vue => voir(this.grille, this.page, this.tour, futs.choisi));

  /** Les notes de la suggestion, à leur place dans la page. */
  voirLesPointilles(): readonly NoteVue[] {
    const { grille: g, page, vue } = this;
    return this.pointilles.flatMap((n) => {
      const k = n.pas;
      if (k >= page.premier + page.pas || k + n.duree <= page.premier) return [];
      const lignes = g.rangeesDe(n, vue.lignes.length);
      return lignes.map((r) => ({ p: k - page.premier, r, l: n.duree, k, neuf: true }));
    });
  }
  /** Une note, un coup que l'app propose, et qu'on n'a pas encore gardé. « rang » : celui de son pas dans la piste. */
  estNeuf(rang: number): boolean {
    if (!this.attente.la) return false;
    return rang % PAS_A_L_ECRAN >= this.ecrite.bout || this.grille.pas[rang] !== this.ecrite.pas[rang];
  }
  /** La note choisie, par son pas, tant qu'elle joue encore ; null : aucune. Un coup d'un kit ne se choisit pas. */
  readonly tenue = $derived.by((): number | null => {
    const { choisie: c, grille: g } = this;
    if (c === null || c.tranche !== this.a.piste || g.genre === 'batterie' || c.rang >= g.longueur) return null;
    return g.actif(g.pasA(c.rang, 0)) ? c.rang : null;
  });
  /** Celle que règle THIS NOTE : celle qu'on tient, sinon la première du motif. */
  readonly reglee = $derived.by((): number | null => {
    const { grille: g } = this;
    if (this.tenue !== null || !this.presente || g.genre === 'batterie') return this.tenue;
    const k = g.pas.findIndex((p, i) => i < g.longueur && g.actif(p));
    return k < 0 ? null : k;
  });
  /** Sa place dans la piste : c'est là que se règlent sa chance, son avance. */
  readonly place = $derived.by((): number | null =>
    this.reglee === null ? null : placeDe(this.reglee, this.variation),
  );
  choisir(rang: number | null): void {
    this.choisie = rang === null ? null : { tranche: this.a.piste, rang };
  }

  /** Ce que porte un pas, par son rang dans la piste : ce qu'on en voit, et ce qu'on n'en voit pas. */
  ecritA(rang: number): Pas | undefined {
    return this.grille.pas[rang];
  }

  // --- Les pages -------------------------------------------------------------------------------------------

  /** La page d'après, et la première après la dernière. */
  tourner(): void {
    const { page, pages } = this.page;
    this.montrer((page + 1) % pages);
  }
  private pageDuPas(k: number): number {
    return Math.floor(k / pasParPage(this.grille.colonnes, this.large));
  }
  private montrer(page: number): void {
    this.voulue = page;
    this.retenue = this.pasLu >= 0;
  }
  /** La lecture a avancé, ou s'est arrêtée (Grille.svelte le dit) : elle reprend la page qu'on retenait quand elle y
   * passe ; arrêtée, on reste où l'on était. */
  suivre(): void {
    if (this.pasLu < 0) {
      this.retenue = false;
      return;
    }
    const la = this.pageDuPas(this.pasLu);
    if (this.retenue && la === this.voulue) this.retenue = false;
    if (!this.retenue) this.voulue = la;
  }

  // --- Ce que l'app propose ----------------------------------------------------------------------------------

  /** Prend ce que l'app glisse d'elle-même. Une réponse double le motif : on l'entend d'abord, puis KEEP. Ce qui est sur
   * une autre page se montre avant de se prendre. */
  prendre(): void {
    const s = this.suggestion;
    if (s === null) return;
    const [une] = this.pointilles;
    if (s.longueur > this.ecrite.longueur) this.proposer(s);
    else if (une !== undefined && this.voirLesPointilles().length === 0) this.montrer(this.pageDuPas(une.pas));
    else this.a.faire(this.detourner(s.operation), nouveauGeste());
  }
  /** Fait entendre une proposition, comptée dans la phrase, et va à la page où elle commence s'il n'y en a rien sur celle-ci. */
  proposer(x: { readonly tranche: number; readonly operation: Operation }): void {
    this.lacher();
    this.attente.entendre({ tranche: x.tranche, operation: detourner(x.operation, x.tranche, this.variation) });
    if (!this.attente.la || this.pasLu >= 0) return;
    const { premier, pas } = this.page;
    const { grille: g } = this;
    const neuves = g.pas.flatMap((x, i) => (g.seJoue(i) && g.actif(x) && this.estNeuf(i) ? [i % PAS_A_L_ECRAN] : []));
    const une = neuves.length === 0 ? undefined : Math.min(...neuves);
    if (une === undefined || neuves.some((k) => k >= premier && k < premier + pas)) return;
    this.montrer(this.pageDuPas(une));
  }
  garder(): void {
    this.etendue = null;
    this.attente.garder();
  }
  revenir(): void {
    this.etendue = null;
    this.attente.revenir();
  }
  /** Vide le motif ; faux : il l'était. */
  vider(): boolean {
    const { grille: g } = this;
    if (!this.presente || !g.pas.some((p) => p !== PAS_VIDE && (g.actif(p) || Object.keys(p.verrous).length > 0)))
      return false;
    this.lacher();
    this.attente.revenir();
    this.etendue = null;
    this.choisir(null);
    this.a.faire({ op: 'vider_motif', tranche: this.a.piste }, nouveauGeste());
    return true;
  }

  // --- Changer les pas ----------------------------------------------------------------------------------------

  /** Ce que ce geste fait des pas d'avant lui. */
  private changer(f: (avant: Motif) => Motif): void {
    const p = this.prise;
    if (p === null) return;
    const apres = f(p.avant);
    if (p.proposee === null) {
      const o = versCela(p.grille.tranche, this.grille.pas, apres);
      if (o !== null) this.a.faire(this.detourner(o), p.geste);
      return;
    }
    const o = versCela(p.grille.tranche, p.avant, apres);
    const operation: Operation =
      o === null ? p.proposee : { op: 'ensemble', nom: 'pas', operations: [p.proposee, this.detourner(o)] };
    this.attente.entendre({ tranche: p.grille.tranche, operation });
  }
  private commencer(): Prise {
    const { grille, page } = this;
    const proposee = this.attente.la ? (this.attente.ici?.operation ?? null) : null;
    const { variation } = this;
    const p = { geste: nouveauGeste(), grille, page, avant: grille.pas, proposee, variation };
    this.prise = p;
    return p;
  }

  /** Un doigt tombe en (x, y), dans les unités du dessin ; « m » : où tombe chaque chose. null : hors de la grille.
   * « choisir » : ce qu'il faut faire quand on a tenu une note. */
  appuyer(m: Mesures, x: number, y: number, choisir: (k: number) => void): Geste | null {
    if (!this.presente || this.prise !== null) return null;
    const [p, r] = caseEn(m, x, y);
    if (r < 0 || r >= m.rangs || p >= m.pas) return null;
    return this.grille.genre === 'batterie' ? this.surUnKit(p, r) : this.surUneLigne(m, x, y, p, r, choisir);
  }

  private surUnKit(p: number, r: number): Geste {
    const fut = futDe(r);
    futs.choisir(fut);
    if (p < 0) {
      this.frapper(fut, FORCES.fort);
      return { fin: () => this.lacherLeSon() };
    }
    const { grille: g, page } = this.commencer();
    const k = page.premier + p;
    const avant = g.pasA(k, fut);
    const neuf = !g.actif(avant);
    const force = neuf ? FORCES.fort : g.valeur(avant, 'velocite');
    this.vif = r;
    if (neuf) this.changer((l) => un.poser(g, l, k, fut));
    this.frapper(fut, force);
    let bouge = false;
    return {
      bouge: (_x, _y, _dx, _dy, _tx, ty) => {
        bouge = true;
        const v = borne(
          force - (ty / PAR_CRAN) * (FORCES.fort / CRANS),
          FORCES.fort / CRANS,
          Math.max(FORCES.fort, force),
        );
        this.changer((l) => un.forcer(g, neuf ? un.poser(g, l, k, fut) : l, k, fut, v));
      },
      fin: () => {
        if (!bouge && !neuf) this.changer((l) => un.retirer(g, l, k, fut));
        this.finir();
      },
    };
  }

  private surUneLigne(m: Mesures, x: number, y: number, p: number, r: number, choisir: (k: number) => void): Geste {
    if (p < 0) {
      // Le nom d'une ligne : on l'entend.
      const { grille: g } = this;
      this.sonner(g.notesA(this.tour + this.page.premier, r), FORCES.fort);
      return { fin: () => this.lacherLeSon() };
    }
    const sous = noteSous(this.grille, m, this.vue, x, y);
    const { grille: g, page } = this.commencer();
    this.vif = r;
    /** Le pas du motif, et la ligne, sous le doigt : il peut sortir de la grille, pas la note. */
    const pasEn = (X: number): number => page.premier + borne(caseEn(m, X, m.y0)[0], 0, m.pas - 1);
    const ligneEn = (Y: number): number => borne(caseEn(m, m.x0, Y)[1], 0, m.rangs - 1);

    if (sous === null) {
      const k = page.premier + p;
      let ligne = r;
      /** Une note posée là où une autre joue la remplace, et garde ce que portait le pas. */
      const posee = (l: Motif, duree: number): Motif => un.durer(g, un.poser(g, l, k, ligne), k, duree);
      this.changer((l) => un.poser(g, l, k, ligne));
      this.entendre(k);
      return {
        bouge: (X, Y) => {
          const autre = g.chante ? ligneEn(Y) : ligne;
          const change = autre !== ligne;
          ligne = this.vif = autre;
          this.changer((l) => posee(l, pasEn(X) - k + 1));
          if (change) this.entendre(k);
        },
        fin: () => this.finir(),
      };
    }

    const { k } = sous;
    const choisie = this.tenue === k;
    let ici = k;
    let tenue = false;
    let quoi: 'attend' | 'tirer' | 'mener' = 'attend';
    const minuteur = setTimeout(() => {
      if (quoi !== 'attend') return;
      tenue = true;
      this.choisir(k);
      choisir(k);
    }, TENIR);
    this.entendre(k);
    let ligne = r;
    return {
      bouge: (X, Y, _dx, _dy, tx, ty) => {
        clearTimeout(minuteur);
        // Son bout se tire de côté ; vers le haut ou le bas, c'est toute la note qui vient.
        if (quoi === 'attend') quoi = sous.bout && Math.abs(tx) >= Math.abs(ty) ? 'tirer' : 'mener';
        if (quoi === 'tirer') {
          this.changer((l) => un.durer(g, l, k, borne(pasEn(X) - k + 1, 1, g.longueur - k)));
          return;
        }
        // On la tient par où on l'a prise ; elle ne prend pas la place d'une autre.
        const vers = borne(k + pasEn(X) - (page.premier + p), 0, g.longueur - 1);
        if (vers === k || !g.actif(g.pasA(vers, 0))) ici = vers;
        const autre = g.chante ? ligneEn(Y) : r;
        const change = autre !== ligne;
        ligne = this.vif = autre;
        this.changer((l) => mener(g, l, k, ici, r - ligne));
        // La note choisie le reste, où qu'on la mène.
        if (choisie) this.choisir(ici);
        if (change) this.entendre(ici);
      },
      fin: () => {
        clearTimeout(minuteur);
        if (quoi === 'attend' && !tenue) this.changer((l) => un.retirer(g, l, k, 0));
        this.finir();
      },
    };
  }
  /** Le doigt se lève : les lignes restent où elles étaient, et s'étendent si une note est arrivée au bord. */
  private finir(): void {
    const p = this.prise;
    this.prise = null;
    this.vif = -1;
    this.lacherLeSon();
    if (p === null) return;
    // La page qu'on regardait : la lecture ne la tourne que quand elle y revient.
    if (this.pasLu < 0) this.voulue = p.page.page;
    const { etendue } = p.grille;
    if (etendue !== null) this.etendue = { tranche: p.grille.tranche, signe: this.signe, e: etendue };
  }
  /** Tout s'arrête : la grille s'en va, on change de piste. */
  lacher(): void {
    if (this.prise !== null) this.finir();
    this.lacherLeSon();
  }

  // --- Entendre ------------------------------------------------------------------------------------------------

  /** La note de ce pas, à l'arrêt : en lecture, la boucle la joue à son tour. */
  private entendre(k: number): void {
    const { grille: g } = this;
    const { notes } = g.partition.notes(this.tour + k);
    this.sonner(g.partition.sens === SENS.hasard ? notes.slice(0, 1) : notes, g.valeur(g.pasA(k, 0), 'velocite'));
  }
  private sonner(notes: readonly number[], velocite: number): void {
    this.lacherLeSon();
    if (this.l.joue) return;
    this.sonnent = [...notes];
    for (const n of notes) {
      this.ecarter(n);
      this.a.jeu.jouer(this.a.piste, n, velocite);
    }
  }
  private frapper(fut: number, velocite: number): void {
    this.lacherLeSon();
    if (this.l.joue) return;
    this.frappe = fut;
    this.ecarter(fut);
    this.a.jeu.frapper(this.a.piste, fut, velocite);
  }
  /** Ce qu'on fait entendre n'est pas joué pour de bon : ● ne le garde pas. */
  private ecarter(note: number): void {
    if (this.a.magasin.pret) this.a.prises.ecarter(this.a.piste, note);
  }
  private lacherLeSon(): void {
    for (const n of this.sonnent) this.a.jeu.relacher(n);
    this.sonnent = [];
    if (this.frappe !== null) this.a.jeu.lever(this.frappe);
    this.frappe = null;
  }
}

export const laGrille = new LaGrille(atelier, lecture, enAttente, jouee);
