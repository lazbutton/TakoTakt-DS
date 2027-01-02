// Ce qu'on tient dans COMPO : les notes prises, celles qu'on a copiées, le pas d'où l'on part, les lignes qu'on voit. Rien
// du morceau, rien qui se garde avec lui.
//
// Dans COMPO, la grille montre la variation qui joue ; pendant qu'une autre attend la mesure, celle-là. On ne choisit donc jamais
// ce qu'on regarde à côté de ce qu'on entend : changer de lettre ou de scène change la grille avec le son.
//
// Dans COMPOSE, elle montre ce que ce bras joue dans la section choisie (compose.section), qu'on l'entende ou non, et c'est là
// qu'on écrit : le premier mouvement d'un geste met d'abord le motif à part, si une autre section le joue aussi
// (../compose/editeur/ecrire.ts). Tout ce qui écrit dans un bras passe par « ecrire » ou par « dans ».
import { LETTRES_PAR_PAGE } from '../../bras/pas/ecrite';
import { attendue, jouee } from '../../bras/pas/jouee';
import { idee } from '../harmonie/idee.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { caseDuBras, variationJouee, type Operation, type Projet } from '../../../modele';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { avis } from '../compose/editeur/avis.svelte';
import { dansLaSection, ecrireLeMotif, lesEtapes, type Ecrit } from '../compose/editeur/ecrire';
import { sectionEcrite } from '../compose/editeur/ou';
import { lecture } from '../compose/lecture.svelte';
import { tirage } from '../compose/ligne/tirage.svelte';
import { rendreALaSection } from '../rec/section';
import {
  borneHaut,
  cadrer,
  caseDe,
  enUne,
  futDe,
  pasDe,
  notes,
  porter,
  revenus,
  versCela,
  voir,
  type Motif,
  type Note,
  type Presse,
  type Vue,
} from './loi';

/** Un rectangle qu'on tire autour des notes : en pas, et en lignes. */
export interface Cadre {
  readonly k0: number;
  readonly k1: number;
  readonly l0: number;
  readonly l1: number;
}

class Ecriture {
  private prises = $state.raw<{ readonly cle: string; readonly cs: readonly number[] }>({ cle: '', cs: [] });
  presse = $state.raw<Presse | null>(null);
  /** SELECT : le prochain rectangle prend des notes, sans rien écrire. */
  choisit = $state(false);
  /** De combien de pages on a tourné les lettres, tant qu'on regarde la même variation. */
  private tournees = $state.raw({ la: '', n: 0 });
  /** La page de lettres que montre la ligne, parmi « pages » : 0, de A à D ; 1, de E à H… Celle de la variation d'abord. */
  lettres(tranche: number, pages: number): number {
    const depart = this.depart(tranche);
    const { la, n } = this.tournees;
    return (Math.floor(depart / LETTRES_PAR_PAGE) + (la === `${tranche} ${depart}` ? n : 0)) % pages;
  }
  tournerLesLettres(tranche: number, pages: number): void {
    const la = `${tranche} ${this.depart(tranche)}`;
    this.tournees = { la, n: ((this.tournees.la === la ? this.tournees.n : 0) + 1) % pages };
  }
  /** On les a prises exprès, une seule comprise : la ligne dit ce qu'on peut en faire. */
  private expres = $state(false);
  cadre = $state.raw<Cadre | null>(null);
  /** Le dernier pas touché : on y colle, le dessin le montre. « neuf » : depuis la dernière copie. */
  private ou = $state.raw<{ readonly k: number; readonly neuf: boolean }>({ k: 0, neuf: false });

  /** La section où l'on écrit ; null : dans COMPO, la lettre qui joue. */
  readonly section = $derived(sectionEcrite());
  /** La variation d'où part la phrase de ce bras, telle qu'elle est écrite. */
  depart(tranche = atelier.piste): number {
    const { section } = this;
    return section === null ? (attendue(tranche) ?? jouee(tranche)) : variationJouee(atelier.projet, tranche, section);
  }
  /** À part : le moteur redit trente fois par seconde la variation qui joue, et la même ne refait pas la phrase. */
  private readonly leDepart = $derived(this.depart(atelier.piste));
  /** Ce qu'on montre : ce que l'app propose, sinon le morceau. null : aucun bras. Une idée peut mettre la section à part : sa
   * lettre se lit dans ce qu'on montre. */
  readonly vue = $derived.by((): Vue | null => {
    const { section } = this;
    const p = atelier.essai ?? atelier.projet;
    const t = atelier.piste;
    const v = voir(p, t, section === null ? this.leDepart : variationJouee(p, t, section), section);
    return v !== null && enAttente.la ? { ...v, propose: true } : v;
  });
  /** La même phrase, telle qu'elle est maintenant. Dans COMPOSE, celle de sa section, même si la page en montre une autre depuis :
   * ce qu'on a commencé là (un clic, une valeur qu'on tape, un menu ouvert) s'y finit. */
  relire(v: Vue): Vue | null {
    if (v.section === null || (v.section === this.section && v.tranche === atelier.piste)) return this.vue;
    const p = atelier.essai ?? atelier.projet;
    return voir(p, v.tranche, variationJouee(p, v.tranche, v.section), v.section);
  }
  /** Cette phrase est celle qu'on entend : la tête de lecture y passe. */
  readonly sEntend = $derived.by((): boolean => {
    const { vue: v } = this;
    return v !== null && (v.section === null || lecture.joue === v.section) && jouee(v.tranche) === v.depart;
  });
  /** Dans cette section, ce bras se tait : son motif l'y attend, et s'y montre éteint. */
  readonly seTait = $derived.by((): boolean => {
    const { section } = this;
    return section !== null && caseDuBras(atelier.essai ?? atelier.projet, section, atelier.piste)?.joue === false;
  });
  /** Ce qu'on tient est à ce bras et à cette lettre ; dans COMPOSE, à cette section : son motif peut devenir le sien sous la
   * souris, et changer de lettre, sans qu'on perde les notes prises. */
  private cleDe(v: Vue | null): string {
    const ou = v === null ? '' : v.section === null ? `${v.depart}` : `section ${v.section}`;
    return `${atelier.fichier?.chemin ?? ''} ${v?.tranche ?? atelier.piste} ${ou} ${v?.sorte ?? ''}`;
  }
  private readonly cle = $derived(this.cleDe(this.vue));
  /** À part : ranger les zones ne lit qu'elle, et ne refait rien à chaque note. */
  readonly sorte = $derived(this.vue?.sorte ?? null);
  readonly notes = $derived(this.vue === null ? [] : notes(this.vue));

  // --- Prendre -------------------------------------------------------------------------------------------

  /** Les cases prises, dans l'ordre ; ailleurs, ou ôtés entre-temps, ils ne le sont plus. */
  readonly sel = $derived.by((): readonly number[] => {
    const { cle, cs } = this.prises;
    if (cle !== this.cle || cs.length === 0) return [];
    const la = new Set(this.notes.map((x) => x.c));
    return cs.filter((c) => la.has(c)).toSorted((a, b) => a - b);
  });
  /** Celles qui sont prises dans cette phrase : on peut en montrer une autre. */
  prisesDans(v: Vue): readonly number[] {
    const { vue, prises } = this;
    if (vue !== null && this.cleDe(v) === this.cle) return this.sel;
    if (prises.cle !== this.cleDe(v)) return [];
    const la = new Set(notes(v).map((x) => x.c));
    return prises.cs.filter((c) => la.has(c)).toSorted((a, b) => a - b);
  }
  /** « v » : la phrase du geste qui les prend ; on peut en regarder une autre avant qu'il finisse. */
  prendre(cs: readonly number[], expres = false, v: Vue | null = this.vue): void {
    this.prises = { cle: this.cleDe(v), cs: [...new Set(cs)] };
    this.expres = expres && cs.length > 0;
  }
  readonly actions = $derived(this.sel.length > 1 || (this.expres && this.sel.length > 0));
  /** Plus rien n'est pris. Rend faux s'il n'y avait rien. */
  lacher(): boolean {
    const avait = this.sel.length > 0 || this.choisit;
    this.prendre([]);
    this.choisit = false;
    return avait;
  }

  // --- D'où l'on part ------------------------------------------------------------------------------------------

  /** La case touchée, et son pas dans la phrase. */
  get case(): number {
    const { k: c } = this.ou;
    return caseDe(futDe(c), Math.min(pasDe(c), (this.vue?.n ?? 1) - 1));
  }
  get pas(): number {
    return pasDe(this.case);
  }
  toucher(c: number): void {
    this.ou = { k: c, neuf: true };
  }
  copie(x: Presse | null): void {
    if (x === null) return;
    this.presse = x;
    this.ou = { ...this.ou, neuf: false };
  }
  /** Où l'on colle : au pas qu'on a touché depuis, sinon à la même place, dans cette lettre ou une autre. */
  get cible(): number {
    return this.ou.neuf ? this.pas : (this.presse?.de ?? 0);
  }

  // --- Les lignes qu'on voit --------------------------------------------------------------------------------

  /** Hors de Svelte : la grille les pose en se dessinant. Elles ne bougent jamais sous la souris ; elles se choisissent en
   * arrivant sur un bras, une variation, une gamme. */
  private hauts: Record<number, number | undefined> = {};
  private pour = '';
  private tour = $state(0);
  haut(v: Vue, lignes: number): number {
    void this.tour;
    const cle = `${this.cle} ${v.gamme.tonique} ${v.gamme.mode} ${lignes}`;
    const avant = this.hauts[v.tranche] ?? null;
    if (avant !== null && cle === this.pour) return avant;
    this.pour = cle;
    const haut = cadrer(v.gamme, notes(v).map((x) => x.hauteur), avant, lignes); // prettier-ignore
    this.hauts[v.tranche] = haut;
    return haut;
  }
  /** Ce qu'on enregistre peut tomber hors de ce qu'on voit : la grille va le chercher. La souris, elle, est ailleurs. */
  recadrer(): void {
    this.pour = '';
    this.tour++;
  }
  defiler(v: Vue, lignes: number, haut: number): void {
    const vers = borneHaut(v.gamme, haut, lignes);
    if (vers === this.hauts[v.tranche]) return;
    this.hauts[v.tranche] = vers;
    this.tour++;
  }

  /** Ce qui est écrit de cette phrase, sans ce que l'app propose. */
  ecrites(v: Vue): readonly Note[] {
    const depart = v.section === null ? v.depart : this.depart(v.tranche);
    const ici = voir(atelier.projet, v.tranche, depart, v.section);
    return ici === null ? [] : notes(ici);
  }

  // --- Écrire ------------------------------------------------------------------------------------------------------

  /** Mène le bras à ce motif, depuis ce qui est écrit maintenant. « numero » : tout le geste, un seul « défaire ». « v » est
   * la phrase où il a commencé ; il écrit dans sa section jusqu'au bout, même si l'on en regarde une autre. */
  ecrire(v: Vue, motif: Motif, numero: number): void {
    // Ce qu'on dessinait par-dessus s'en est allé au milieu du geste : il n'a plus où aller.
    if (v.propose === true && !enAttente.la) return;
    if (v.section !== null) return this.ecrireChezElle(v, motif, numero);
    const ici = voir(atelier.projet, v.tranche, v.depart);
    if (ici?.sorte !== v.sorte) return;
    const o = enUne('pas', versCela(v, ici.motif, motif));
    if (o !== null && !idee.retoucher(v.tranche, o)) atelier.faire(o, numero);
  }
  /** Écrit dans ce bras, là où l'on est, ce que rend « quoi » : il reçoit le morceau où la section a déjà son motif à elle, et la
   * lettre d'où il part. Une ou plusieurs fois sous un même numéro : un seul « défaire ». Rend faux s'il n'y avait rien à
   * écrire. */
  dans(tranche: number, quoi: (p: Projet, depart: number) => Operation | null, numero: number): boolean {
    const { section } = this;
    if (section !== null) return this.poser(section, tranche, (p) => dansLaSection(p, section, tranche, quoi), numero);
    const o = quoi(atelier.projet, this.depart(tranche));
    if (o === null) return false;
    if (!idee.retoucher(tranche, o)) atelier.faire(o, numero);
    return true;
  }

  /** Ce qu'il faut refaire à l'envers pour que le geste n'ait rien mis à part. */
  private aPart: { readonly numero: number; readonly retour: readonly Operation[] } | null = null;
  /** La phrase d'où part le geste : une note qu'il vient de poser n'y est pas, et y revenir n'est pas l'ôter. */
  private origine: { readonly numero: number; readonly v: Vue } | null = null;
  private ecrireChezElle(v: Vue, vers: Motif, numero: number): void {
    const { section, tranche } = v;
    if (section === null) return;
    if (this.origine?.numero !== numero) this.origine = { numero, v };
    const { v: la } = this.origine;
    const motif = revenus(v, vers);
    this.poser(section, tranche, (p) => ecrireLeMotif(p, v, motif), numero);
    // Revenu d'où il est parti, le geste n'a rien écrit : la section rejoue le motif qu'elle partageait.
    if (this.aPart?.numero !== numero || versCela(la, la.motif, revenus(la, porter(v, motif, la))).length > 0) return;
    for (const o of this.aPart.retour) atelier.faire(o, numero);
    this.aPart = null;
    avis.oublier(numero);
  }
  /** « quoi » : ce qu'on écrit dans ce morceau, celui qui est écrit, ou celui que VARY et le dé proposent. */
  private poser(section: number, tranche: number, quoi: (p: Projet) => Ecrit | null, numero: number): boolean {
    if (tirage.tient?.tranche === tranche && tirage.tient.section === section) {
      tirage.retoucher(numero, quoi);
      return true;
    }
    const e = quoi(atelier.projet);
    if (e === null) return false;
    if (idee.retoucher(tranche, e.notes, e)) return true;
    rendreALaSection(section, tranche);
    for (const o of lesEtapes(e)) atelier.faire(o, numero);
    if (e.retour.length > 0)
      this.aPart = { numero, retour: [...e.retour, ...(this.aPart?.numero === numero ? this.aPart.retour : [])] };
    avis.ecrit(section, tranche, numero, e);
    return true;
  }
}
export const ecriture = new Ecriture();
