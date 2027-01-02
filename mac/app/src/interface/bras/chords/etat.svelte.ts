// Où l'on est dans CHORDS : l'accord qu'on règle est celui de l'établi (placeChoisie), gardé avec le morceau ; ici, ce qui ne
// se garde pas.
import { nombreDAccords, placeChoisie } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { premierVu } from './loi';

class Chords {
  /** Un degré vient d'être posé : le dessin du haut dit où aller ensuite. Autre chose le referme. */
  poteau = $state(false);
  /** La place du premier accord qu'on voit, dans sa suite. Hors de Svelte : la page le pose en se dessinant. */
  private premier = 0;
  get debut(): number {
    return (this.premier = premierVu(nombreDAccords(atelier.projet), placeChoisie(), this.premier));
  }
}
export const chords = new Chords();
