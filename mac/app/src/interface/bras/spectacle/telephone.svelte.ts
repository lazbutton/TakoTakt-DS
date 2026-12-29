// Quelle interface va avec la façon dont on tient le téléphone : debout, les bras ; couché, ce qu'a choisi VIEW. Le moteur
// parti pour de bon se dit et se relance sur l'établi : couché, c'est lui qu'on montre alors.
import { untrack } from 'svelte';

import { etabli } from '../../etat/etabli.svelte';
import { couche } from './couche.svelte';

export type Laquelle = 'bras' | 'spectacle' | 'etabli';

/** Dit laquelle poser, tout de suite puis à chaque changement ; deux fois la même ne se redit pas. */
export function suivreLeTelephone(poser: (quoi: Laquelle) => void): void {
  const portrait = matchMedia('(orientation: portrait)');
  let debout = $state(portrait.matches);
  portrait.addEventListener('change', () => (debout = portrait.matches));
  const laquelle = (): Laquelle => {
    if (debout) return 'bras';
    return couche.montre === 'etabli' || etabli.choix === 'panne' ? 'etabli' : 'spectacle';
  };
  let posee: Laquelle | null = null;
  const suivre = (): void => {
    const quoi = laquelle();
    if (quoi === posee) return;
    posee = quoi;
    untrack(() => poser(quoi));
  };
  // La première tout de suite : la page se montre avant que Svelte n'ait fait ses effets.
  suivre();
  $effect.root(() => {
    $effect(suivre);
  });
}
