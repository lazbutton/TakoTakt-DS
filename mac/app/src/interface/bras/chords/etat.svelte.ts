// Où l'on est dans CHORDS : l'accord qu'on règle est celui de l'établi (rangChoisi), gardé avec le morceau ; ici, ce qui ne
// se garde pas.
import { rangChoisi } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { nombreDAccords, premierVu } from './loi';

class Chords {
  /** Un degré vient d'être posé : le dessin du haut dit où aller ensuite. Autre chose le referme. */
  poteau = $state(false);
  /** Le premier accord qu'on voit. Hors de Svelte : la page le pose en se dessinant. */
  private premier = 0;
  get debut(): number {
    return (this.premier = premierVu(nombreDAccords(atelier.projet), rangChoisi(), this.premier));
  }
}
export const chords = new Chords();
