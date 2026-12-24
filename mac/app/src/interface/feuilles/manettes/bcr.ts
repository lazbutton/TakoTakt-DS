// Ce que la BCR32 montre du morceau, sur son dessin : la piste choisie. Huit colonnes, huit places.
import { atelier } from '../../etat/atelier.svelte';
import { CADRE } from '../../textes/cadre';
import { macrosDe } from './vivant';

export interface Bcr {
  /** La colonne allumée en haut : la place de la piste, de 0 à 7 ; −1 : il n'y a pas de piste. */
  colonne: number;
  teinte: string;
  /** Les huit macros de cette piste : leur nom, leur valeur de 0 à 1. */
  macros: { nom: string; place: number }[];
}

export function montreDuBcr(): Bcr {
  const tranche = atelier.piste;
  const son = atelier.projet.pistes[tranche]?.son;
  return {
    colonne: atelier.places.indexOf(tranche),
    teinte: atelier.teinteDe(tranche) ?? 'rose',
    macros: macrosDe(tranche).map((place, k) => ({ nom: son?.macros[k]?.nom || CADRE.dock.macro(k + 1), place })),
  };
}
