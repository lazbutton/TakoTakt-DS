// Ce qu'un écran regarde du moteur, le temps qu'il est là : à appeler une fois, à sa création.
//   regarder(() => ({ sondes: atelier.piste }));
import { untrack } from 'svelte';

import { atelier } from './atelier.svelte';
import type { Regard } from './regards.svelte';

/** « quoi » est relu quand ce qu'il lit change : une autre piste, une autre demande. */
export function regarder(quoi: () => Regard): void {
  $effect(() => {
    const r = quoi();
    return untrack(() => atelier.regards.ajouter(r));
  });
}
