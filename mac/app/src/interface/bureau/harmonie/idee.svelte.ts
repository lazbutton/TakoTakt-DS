// IDEA : ce que la pieuvre propose pour la mesure où l'on écrit. On l'entend, la grille la montre en pointillé, et rien
// n'est au morceau : KEEP l'écrit, d'une annulation ; ANOTHER en tire une autre ; BACK la rend. Aller ailleurs la rend aussi.
// Ce qu'elle propose est la loi de l'iPhone (../../bras/idee-loi.ts), et elle attend où la sienne attend (enAttente).
import { NOMBRES } from '../../../gen/registre';
import { untrack } from 'svelte';

import { PAS_PAR_VARIATION, type Operation, pasEcrit, PAS_PAR_MOITIE } from '../../../modele';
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
  /** En demande une, ou une autre. « pas » : où l'on écrit dans la phrase ; ANOTHER reste sur sa mesure. */
  demander(pas = 0): void {
    const tranche = atelier.piste;
    const la = this.tient ? this.notre : null;
    const depart = departDe(tranche);
    const variation =
      la?.variation ??
      Math.floor(pasEcrit(depart, pas, pas < PAS_PAR_MOITIE ? PAS_PAR_MOITIE : NOMBRES.pas) / PAS_PAR_VARIATION);
    const operation = proposer(atelier.projet, tranche, variation, la?.operation ?? null, () => ++graine);
    if (operation !== null) this.poser(tranche, { operation, depart, variation });
  }
  /** Une proposition faite ailleurs (SPREAD), sur cette mesure de la phrase qu'on montre : elle attend au même endroit. */
  proposer(tranche: number, variation: number, operation: Operation): void {
    this.poser(tranche, { operation, depart: departDe(tranche), variation });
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
