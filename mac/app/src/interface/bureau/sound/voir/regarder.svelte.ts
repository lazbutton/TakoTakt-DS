// Une vue qui se dessine regarde ; ôtée de l'écran, elle ne regarde plus. Elle n'a donc rien à dire à qui la pose.
import type { Regard } from '../../../etat/regards.svelte';
import { tenir } from './tenir';

/** À appeler en dessinant : l'effet qui dessine la zone (../../ecran.svelte.ts) lâche ce regard quand elle se refait, ou s'en va. */
export function regarder(r: Regard): void {
  if ($effect.tracking()) $effect(() => tenir(r));
}
