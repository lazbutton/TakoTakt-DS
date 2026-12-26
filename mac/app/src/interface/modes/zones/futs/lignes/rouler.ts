// Faire rouler un fût qu'on tient (S301, live.rouler) : « pas » de 1 (1/16) à 4 (1/64), 0 : lâché. Tant que le séquenceur
// ne l'a pas appris à l'app, rien.
import { live } from '../../../../etat/live.svelte';

type Rouleur = { rouler?: (tranche: number, fut: number, pas: number, velocite?: number) => void };

export function rouler(tranche: number, fut: number, pas: number, velocite: number): void {
  (live as Rouleur).rouler?.(tranche, fut, pas, velocite);
}
