// Le geste de LINK, le même sur l'iPhone et sur le Mac : relier l'accord choisi à celui d'avant, le faire entendre (à
// l'arrêt), choisir le suivant.
import { choisir, rangChoisi } from '../../etabli/sections/compose/chords/accords';
import { atelier } from '../../etat/atelier.svelte';
import { ecouter } from '../../modes/tiroirs/accords/palette/ecoute';
import { lienDe } from './lier';

export function enchainer(): void {
  const { operation, accord, suivant } = lienDe(atelier.projet, rangChoisi());
  if (operation !== null) atelier.faire(operation);
  choisir(suivant, { muet: true });
  if (!atelier.joue) ecouter(accord);
}
