// Ce que la lecture change à la grille, et qui n'est pas à chaque pas : le tour de la phrase, l'accord qui passe, les notes dont
// ce n'est pas le tour. Chacun se recalcule quand le moteur dit où il en est, et ne refait ce qui le lit que s'il a changé :
// la grille ne se redessine donc pas pendant que la tête de lecture avance (elle est à part, tete.ts).
import { seTait } from '../../../bras/pas/tours';
import { Partition } from '../../../ecrans/pas/partition';
import { atelier } from '../../../etat/atelier.svelte';
import { magasin } from '../../../etat/magasin.svelte';
import { ecriture } from '../etat.svelte';
import { ecrit, futJoue, pasDe } from '../loi';
import { reperes } from './choix.svelte';
import { departDesMotifs } from './depart';
import { accordsSous, filigrane, type AccordSous, type Filigrane } from './lois';

const DOUBLE = 6;
const RIEN: Filigrane = { coups: false, traces: [] };

class Moment {
  private readonly projet = $derived(atelier.essai ?? atelier.projet);
  /** Ce que dure un pas de la phrase, en impulsions. */
  readonly d = $derived.by((): number => {
    const v = ecriture.vue;
    const piste = v === null ? undefined : this.projet.pistes[v.tranche];
    return v === null || piste === undefined ? DOUBLE : new Partition(this.projet.morceau, piste, v.tranche).d;
  });
  private readonly lus = $derived(ecriture.vue?.lus ?? 1);
  /** Le pas du morceau où l'on est, entier ; −1 : à l'arrêt. */
  private readonly pas = $derived(atelier.joue && magasin.position !== null ? Math.floor(magasin.position.pas_morceau) : -1); // prettier-ignore
  /** Le pas de la phrase, compté depuis le début du morceau ; −1 : à l'arrêt, ou ce bras joue une autre lettre. */
  private readonly rang = $derived(this.pas < 0 || !ecriture.sEntend ? -1 : Math.floor((this.pas * DOUBLE) / this.d));
  /** Le premier pas des motifs, compté de même. */
  private readonly debut = $derived(this.pas < 0 ? 0 : departDesMotifs(this.pas) / this.d);
  /** Combien de pas avaient passé quand la phrase a recommencé. */
  readonly tour = $derived(
    this.rang < 0 ? 0 : this.debut + Math.floor(Math.max(this.rang - this.debut, 0) / this.lus) * this.lus,
  );

  readonly accords = $derived.by((): readonly AccordSous[] => {
    const v = ecriture.vue;
    return v === null || v.sorte === 'kit' || v.sorte === 'tranche' ? [] : accordsSous(this.projet, v, this.tour);
  });
  /** Celui qui passe ; à l'arrêt, celui du dernier pas touché. */
  readonly ici = $derived.by((): number => {
    const k = this.rang < 0 ? ecriture.pas : this.rang - this.tour;
    return this.accords.findIndex((a) => k >= a.k && k < a.fin);
  });

  /** La lettre d'où part l'autre bras ; à part, comme la nôtre (../etat.svelte.ts). */
  private readonly sonDepart = $derived(reperes.autre === null ? 0 : ecriture.depart(reperes.autre));
  readonly derriere = $derived.by((): Filigrane => {
    const { autre } = reperes;
    const v = ecriture.vue;
    return autre === null || v === null || reperes.dessous !== 'filigrane' ? RIEN : filigrane(this.projet, v, this.tour, autre, this.sonDepart); // prettier-ignore
  });

  /** Qui s'entend, écrit : le moteur le redit sans cesse, et la même réponse ne refait rien. */
  private readonly entendus = $derived(
    Array.from(atelier.entendues, (x?: boolean) => (x === false ? '-' : '+')).join(''),
  );
  sEntend(tranche: number): boolean {
    return this.entendus[tranche] !== '-';
  }

  /** Les cases qui se taisent à ce tour, écrites : un même texte ne refait rien. */
  private readonly tues = $derived.by((): string => {
    const v = ecriture.vue;
    if (v === null || this.pas < 0) return '';
    return ecriture.notes.filter((x) => x.condition !== 0 && seTait(x.condition, v.tranche, pasDe(ecrit(v, x.c)), this.pas, futJoue(v, x.c))).map((x) => x.c).join(' '); // prettier-ignore
  });
  readonly seTaisent = $derived<ReadonlySet<number>>(new Set(this.tues === '' ? [] : this.tues.split(' ').map(Number)));
}
export const moment = new Moment();
