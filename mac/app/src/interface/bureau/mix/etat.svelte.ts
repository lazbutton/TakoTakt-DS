// La tranche qu'on règle dans MIX : le bras choisi, un retour, ou ce qui sort. Choisir un bras, ici ou ailleurs, ramène à
// lui. Rien n'en est gardé avec le morceau.
import { atelier } from '../../etat/atelier.svelte';
import { bureau } from '../etat.svelte';
import { GENERAL } from './chaine';

class Mix {
  private bus = $state.raw<{ readonly tranche: number; readonly piste: number } | null>(null);

  get choisie(): number {
    return this.bus !== null && this.bus.piste === atelier.piste ? this.bus.tranche : atelier.piste;
  }
  choisir(tranche: number): void {
    if (tranche === this.choisie) return;
    bureau.croix = null;
    if (tranche >= 5 && tranche <= GENERAL) this.bus = { tranche, piste: atelier.piste };
    else {
      this.bus = null;
      bureau.choisir(tranche);
    }
  }
}
export const mix = new Mix();
