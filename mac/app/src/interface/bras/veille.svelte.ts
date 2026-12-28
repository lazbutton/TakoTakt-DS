// Une idée ne vaut que là où on l'a demandée : on va ailleurs, elle est rendue. Changer de bras la rend déjà
// (atelier.choisirPiste). La proposition d'un autre écran n'est pas la nôtre, on n'y touche pas.
import { untrack } from 'svelte';

import type { Operation } from '../../modele';
import { enAttente } from '../etabli/sections/compose/attente.svelte';
import { bras } from './etat.svelte';
import { ici } from './pas/ici.svelte';

interface Notre {
  readonly operation: Operation;
  readonly variation: number;
}
class Veille {
  private notre = $state.raw<Notre | null>(null);
  garder(x: Notre): void {
    this.notre = x;
  }
  /** Elle est encore là, et on regarde ailleurs. */
  get perdue(): boolean {
    const [x, la] = [this.notre, enAttente.ici];
    if (x === null || la?.operation !== x.operation) return false;
    return bras.onglet !== 'steps' || bras.feuille !== null || ici.variationDe(la.tranche) !== x.variation;
  }
}
export const veille = new Veille();

$effect.root(() => {
  $effect(() => {
    if (veille.perdue) untrack(() => enAttente.revenir());
  });
});
