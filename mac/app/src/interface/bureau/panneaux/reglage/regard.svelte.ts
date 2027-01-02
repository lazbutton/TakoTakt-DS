// Où en sont les LFO du bras qu'on regarde (S807) : le moteur ne le dit que si on le lui demande (../../../etat/regards.svelte.ts).
// SOUND le demande pour lui (../../sound/etat.svelte.ts) ; ailleurs, c'est ici, et seulement quand il y a de quoi : la lecture
// tourne, et quelque chose bouge dans ce bras. À l'arrêt, personne ne demande rien.
import { untrack } from 'svelte';

import { atelier } from '../../../etat/atelier.svelte';
import type { Modulations } from '../../../etat/regards.svelte';
import { bureau } from '../../etat.svelte';
import { bougeToutSeul } from './course';

/** Ce que font les LFO de cette tranche ; null : il ne le dit pas. Le lire en dessinant redessine quand il le dit. */
export const ceQueDitLeMoteur = (tranche: number): Modulations | null => atelier.regards.modulations(tranche);

$effect.root(() => {
  const vise = $derived.by((): number | null => {
    if (!atelier.joue || bureau.lieu === 'sound') return null;
    const { piste } = atelier;
    return bougeToutSeul(atelier.projet, piste) ? piste : null;
  });
  $effect(() => {
    const tranche = vise;
    return tranche === null ? undefined : untrack(() => atelier.regards.ajouter({ sondes: tranche }));
  });
});
