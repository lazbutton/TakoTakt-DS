// La teinte des accords : celle du bras qui les joue, partout où l'on en montre un (les lignes de la grille, l'accord ouvert, son
// panneau). Sans ce bras, aucune : du blanc, plutôt que la couleur d'un autre.
import { lesPistes, sorteDe } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { couleurDuBras, type Teinte } from '../traits';

export function teinteDesAccords(): Teinte | null {
  const p = atelier.projet;
  const place = lesPistes(p).find((x) => sorteDe(p, x.tranche) === 'accords')?.place;
  return place === undefined ? null : couleurDuBras(place);
}
