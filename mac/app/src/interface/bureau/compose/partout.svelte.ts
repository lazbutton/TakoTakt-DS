// Ce qu'on règle sous « BASS · DROP » n'est pas toujours à DROP : PATTERN, l'énergie d'un kit, une boucle qu'on attrape sont au
// bras, et changent toutes ses sections. Qui montre un tel réglage dans COMPOSE le dit.
import { caseDuBras, lesSections } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { bureau } from '../etat.svelte';
import { compose } from './etat.svelte';

class Partout {
  /** On est dans COMPOSE, et le bras choisi joue dans une autre section aussi : un réglage du bras s'y entendra. */
  readonly la = $derived.by((): boolean => {
    if (bureau.lieu !== 'compose') return false;
    const [p, ici, t] = [atelier.projet, compose.section, atelier.piste];
    return lesSections(p).some(({ rang }) => rang !== ici && caseDuBras(p, rang, t)?.joue === true);
  });
}
export const partout = new Partout();
