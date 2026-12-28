// Ce qu'elle annonce d'un dessin, un instant, quand on vient de faire quelque chose. Les sections appellent
// `annoncer(dessin, état)` ; les briques font le reste (`../briques.svelte.ts`) : le dessin passe sur l'étagère, sinon
// sur le premier grand écran qu'on ne règle pas, puis l'écran revient. Jamais un texte d'aide.
import { tick } from 'svelte';

import { briques } from '../briques.svelte';
import type { Annonce } from './dessins';

/** « etat » : ce que lit le dessin ; « duree » : en secondes (1,5 sans rien) ; « sur » : l'écran qu'on préfère. Rend
 * faux s'il n'y avait nulle part où passer. On annonce souvent en refermant une feuille : les écrans de la page ne sont
 * reposés qu'à l'image d'après, qu'on attend. */
export async function annoncer(
  dessin: Annonce,
  etat?: Readonly<Record<string, unknown>>,
  duree?: number,
  sur?: string,
): Promise<boolean> {
  await tick();
  return briques.passer(dessin, etat, duree, sur);
}
