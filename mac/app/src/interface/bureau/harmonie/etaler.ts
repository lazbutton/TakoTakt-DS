// SPREAD sur le Mac : HITS et OVER sont dans PATTERN (../panneaux/motif/), ce qu'ils proposent attend comme une idée
// (./idee.svelte.ts) : la grille le montre en pointillé, la ligne dit KEEP et BACK. La loi est celle de l'iPhone.
import { etaleur } from '../../bras/pas/etaler';
import { idee } from './idee.svelte';

export const etalement = etaleur((tranche, variation, operation) => idee.proposer(tranche, variation, operation));
