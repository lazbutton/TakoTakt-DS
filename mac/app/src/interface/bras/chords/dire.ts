// Faire entendre l'accord qu'on règle, à l'arrêt : en lecture, le morceau le dit.
import { rangChoisi } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { ecouter } from '../../modes/tiroirs/accords/palette/ecoute';
import { lAccord } from './loi';

export function dire(): void {
  if (!atelier.joue) ecouter(lAccord(atelier.essai ?? atelier.projet, rangChoisi()));
}
