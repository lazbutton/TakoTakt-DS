// STEPS : ce que joue le bras choisi, une mesure à la fois. Une mélodie et un kit se peignent (../../grille/) ; les accords,
// la basse et l'arpège, qui suivent l'harmonie, ont seize pas (../../pas/) ; une boucle, ses huit tranches (../../boucle/). La ligne A B C D et les réglages du pas sont
// les mêmes sous les deux.
import { estUneBoucle, sorteDe } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { boucle } from '../../boucle/boucle';
import { grille } from '../../grille/grille';
import type { Page } from '../../page';
import { pas } from '../../pas/pas';

function laSienne(): Page {
  const sorte = sorteDe(atelier.projet, atelier.piste);
  if (estUneBoucle(atelier.projet, atelier.piste)) return boucle;
  return sorte === 'melodie' || atelier.kit ? grille : pas;
}
export const page: Page = {
  besoins: () => laSienne().besoins(),
  dessiner: (X, y, h) => laSienne().dessiner(X, y, h),
  dessin: () => laSienne().dessin(),
  surLeDessin: () => laSienne().surLeDessin?.() ?? null,
};
