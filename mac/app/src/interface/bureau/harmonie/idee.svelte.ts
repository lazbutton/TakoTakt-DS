// IDEA : ce que la pieuvre propose pour la mesure où l'on écrit. On l'entend, la grille la montre en pointillé, et rien
// n'est au morceau : KEEP l'écrit, d'une annulation ; ANOTHER en tire une autre ; BACK la rend. Aller ailleurs la rend aussi.
// Ce qu'elle propose est la loi de l'iPhone (../../bras/idee-loi.ts), et elle attend où la sienne attend (enAttente).
// Sur un kit, ou un bras qui joue ses notes, ‹ › tournent entre cette idée et les motifs prêts (modele/motifs.ts).
import { NOMBRES } from '../../../gen/registre';
import { untrack } from 'svelte';

import { motifsPour, PAS_PAR_MOITIE, PAS_PAR_VARIATION, pasEcrit, poserLeMotif, type Operation } from '../../../modele';
import { autourDe } from '../../bras/idee-loi';
import { proposer } from './proposer';
import { attendue, jouee } from '../../bras/pas/jouee';
import { enAttente } from '../../etabli/sections/compose/attente.svelte';
import { atelier } from '../../etat/atelier.svelte';
import { bureau } from '../etat.svelte';

interface Notre {
  readonly operation: Operation;
  /** D'où partait la phrase, et la mesure qu'elle change. */
  readonly depart: number;
  readonly variation: number;
  /** Le motif qu'on montre, à son rang (motifsPour) ; -1, l'idée tirée au sort. */
  readonly rang: number;
}
/** La mesure d'une piste qu'une proposition change. */
interface Ou {
  readonly tranche: number;
  readonly depart: number;
  readonly variation: number;
}
/** D'où part la phrase que montre COMPO. */
const departDe = (tranche: number): number => attendue(tranche) ?? jouee(tranche);

let graine = Date.now() % 100_000;

class Idee {
  private notre = $state.raw<Notre | null>(null);

  /** On en a une, pour le bras choisi. */
  get tient(): boolean {
    return enAttente.la && this.notre !== null && enAttente.ici?.operation === this.notre.operation;
  }
  /** La place de la barre ; null : on n'en a pas. */
  get place(): number | null {
    return this.tient && this.notre !== null ? this.notre.rang : null;
  }
  /** En demande une, ou une autre. « pas » : où l'on écrit dans la phrase ; ANOTHER reste sur sa mesure. Sans rien à
   * tirer au sort, le premier motif. */
  demander(pas = 0): void {
    const ou = this.ou(pas);
    if (!this.auSort(ou) && motifsPour(atelier.projet, ou.tranche).length > 0) this.unMotif(ou, 0);
  }
  /** La flèche : la place d'à côté. */
  tourner(sens: 1 | -1): void {
    const ou = this.ou(0);
    const motifs = motifsPour(atelier.projet, ou.tranche).length;
    const rang = autourDe(this.place ?? -1, sens, motifs);
    if (rang >= 0) this.unMotif(ou, rang);
    else if (!this.auSort(ou)) this.unMotif(ou, autourDe(rang, sens, motifs));
  }
  /** La mesure de la proposition qu'on tient, sinon celle où l'on écrit. */
  private ou(pas: number): Ou {
    const tranche = atelier.piste;
    const la = this.tient ? this.notre : null;
    const depart = departDe(tranche);
    const variation =
      la?.variation ??
      Math.floor(pasEcrit(depart, pas, pas < PAS_PAR_MOITIE ? PAS_PAR_MOITIE : NOMBRES.pas) / PAS_PAR_VARIATION);
    return { tranche, depart, variation };
  }
  /** Faux : rien à proposer. */
  private auSort({ tranche, depart, variation }: Ou): boolean {
    const la = this.tient ? this.notre : null;
    const operation = proposer(atelier.projet, tranche, variation, la?.operation ?? null, () => ++graine);
    if (operation !== null) this.poser(tranche, { operation, depart, variation, rang: -1 });
    return operation !== null;
  }
  private unMotif({ tranche, depart, variation }: Ou, rang: number): void {
    const operation = poserLeMotif(atelier.projet, tranche, variation, rang);
    this.poser(tranche, { operation, depart, variation, rang });
  }
  /** Une proposition faite ailleurs (SPREAD), sur cette mesure de la phrase qu'on montre : elle attend au même endroit. */
  proposer(tranche: number, variation: number, operation: Operation): void {
    this.poser(tranche, { operation, depart: departDe(tranche), variation, rang: -1 });
  }
  garder(): void {
    if (this.tient) enAttente.garder();
    this.notre = null;
  }
  revenir(): void {
    if (this.tient) enAttente.revenir();
    this.notre = null;
  }
  /** On dessine par-dessus : c'est toujours sa proposition, et rien ne s'écrit. « operation » part du morceau écrit. Rend
   * faux s'il n'y a pas d'idée sur ce bras : à qui écrit de le faire. */
  retoucher(tranche: number, operation: Operation): boolean {
    if (!this.tient || this.notre === null || tranche !== atelier.piste) return false;
    this.poser(tranche, { ...this.notre, operation });
    return true;
  }
  private poser(tranche: number, x: Notre): void {
    this.notre = x;
    enAttente.entendre({ tranche, operation: x.operation });
  }
  /** Elle est encore là, et l'on regarde ailleurs. */
  get perdue(): boolean {
    if (!this.tient || this.notre === null) return false;
    return bureau.lieu !== 'compo' || bureau.feuille !== null || departDe(atelier.piste) !== this.notre.depart;
  }
}
export const idee = new Idee();

$effect.root(() => {
  $effect(() => {
    if (idee.perdue) untrack(() => idee.revenir());
  });
});
