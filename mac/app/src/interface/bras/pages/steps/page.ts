// STEPS : ce que joue le bras choisi, une mesure à la fois. Une mélodie et un kit se peignent (../../grille/) ; les accords,
// la basse et l'arpège, qui suivent l'harmonie, ont seize pas (../../pas/). La ligne A B C D et les réglages du pas sont
// les mêmes sous les deux.
import { sorteDe } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import { grille } from '../../grille/grille';
import type { Page } from '../../page';
import { pas } from '../../pas/pas';

function laSienne(): Page {
  const sorte = sorteDe(atelier.projet, atelier.piste);
  return sorte === 'melodie' || atelier.kit ? grille : pas;
}
export const page: Page = {
  besoins: () => laSienne().besoins(),
  dessiner: (X, y, h) => laSienne().dessiner(X, y, h),
  dessin: () => laSienne().dessin(),
  surLeDessin: () => laSienne().surLeDessin?.() ?? null,
};
