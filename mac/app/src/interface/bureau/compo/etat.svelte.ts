// Ce qu'on tient dans COMPO : les notes prises, celles qu'on a copiées, le pas d'où l'on part, les lignes qu'on voit. Rien
// du morceau, rien qui se garde avec lui.
//
// La grille montre la variation qui joue ; pendant qu'une autre attend la mesure, celle-là. On ne choisit donc jamais ce
// qu'on regarde à côté de ce qu'on entend : changer de lettre ou de scène change la grille avec le son.
import { attendue, jouee } from '../../bras/pas/jouee';
import { idee } from '../harmonie/idee.svelte';
import { atelier } from '../../etat/atelier.svelte';
import {
  borneHaut,
  cadrer,
  caseDe,
  enUne,
  futDe,
  pasDe,
  notes,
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
  /** Les lettres qu'on a tournées : celles de l'autre moitié, tant qu'on regarde la même variation. */
  private tournees = $state.raw('');
  /** La moitié des lettres que montre la ligne : 0, de A à D ; 1, de E à H. */
  moitie(tranche: number): number {
    const depart = this.depart(tranche);
    return (depart < 4 ? 0 : 1) ^ (this.tournees === `${tranche} ${depart}` ? 1 : 0);
  }
  tournerLesLettres(tranche: number): void {
    const la = `${tranche} ${this.depart(tranche)}`;
    this.tournees = this.tournees === la ? '' : la;
  }
  /** On les a prises exprès, une seule comprise : la ligne dit ce qu'on peut en faire. */
  private expres = $state(false);
  cadre = $state.raw<Cadre | null>(null);
  /** Le dernier pas touché : on y colle, le dessin le montre. « neuf » : depuis la dernière copie. */
  private ou = $state.raw<{ readonly k: number; readonly neuf: boolean }>({ k: 0, neuf: false });

  /** La variation d'où part la phrase qu'on montre. */
  depart(tranche = atelier.piste): number {
    return attendue(tranche) ?? jouee(tranche);
  }
  /** À part : le moteur redit trente fois par seconde la variation qui joue, et la même ne refait pas la phrase. */
  private readonly leDepart = $derived(this.depart(atelier.piste));
  /** Ce qu'on montre : ce que l'app propose, sinon le morceau. null : aucun bras. */
  readonly vue = $derived.by((): Vue | null => voir(atelier.essai ?? atelier.projet, atelier.piste, this.leDepart));
  private readonly cle = $derived(`${atelier.fichier?.chemin ?? ''} ${atelier.piste} ${this.vue?.depart ?? ''} ${this.vue?.sorte ?? ''}`); // prettier-ignore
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
  prendre(cs: readonly number[], expres = false): void {
    this.prises = { cle: this.cle, cs: [...new Set(cs)] };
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
    const ici = voir(atelier.projet, v.tranche, v.depart);
    return ici === null ? [] : notes(ici);
  }

  // --- Écrire ------------------------------------------------------------------------------------------------------

  /** Mène le bras à ce motif, depuis ce qui est écrit maintenant. « numero » : tout le geste, un seul « défaire ». */
  ecrire(v: Vue, motif: Motif, numero: number): void {
    const ici = voir(atelier.projet, v.tranche, v.depart);
    if (ici?.sorte !== v.sorte) return;
    const o = enUne('pas', versCela(v, ici.motif, motif));
    if (o !== null && !idee.retoucher(v.tranche, o)) atelier.faire(o, numero);
  }
}
export const ecriture = new Ecriture();
