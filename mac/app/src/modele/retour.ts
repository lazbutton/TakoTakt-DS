// Le point de retour (S724) : le morceau tel qu'on l'a posé, et l'opération qui l'y ramène, d'une seule annulation.
import { differences, type Operation } from './operations';
import type { Projet } from './projet';

/** Ce qui ramène « ici » à « point » ; null : le morceau n'en a pas bougé. Son nom (et donc son fichier) et ce que montre
 * l'écran restent ceux d'à présent. */
export function retourAu(point: Projet, ici: Projet): Operation | null {
  const noeuds = differences(point, ici).filter(({ chemin }) => chemin[0] !== 'ecran' && chemin[0] !== 'nom');
  return noeuds.length === 0 ? null : { op: 'remettre', noeuds };
}
