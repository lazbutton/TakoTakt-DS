// Ce qu'elle annonce d'un dessin, un instant, quand on vient de faire quelque chose. Les sections appellent
// `annoncer(dessin, état)` ; les briques font le reste (`../briques.svelte.ts`) : le dessin passe sur l'étagère, sinon
// sur le premier grand écran qu'on ne règle pas, puis l'écran revient. Jamais un texte d'aide.
import { briques } from '../briques.svelte';
import type { Annonce } from './dessins';

/** « etat » : ce que lit le dessin ; « duree » : en secondes (1,5 sans rien) ; « sur » : l'écran qu'on préfère. */
export const annoncer = (
  dessin: Annonce,
  etat?: Readonly<Record<string, unknown>>,
  duree?: number,
  sur?: string,
): boolean => briques.passer(dessin, etat, duree, sur);
