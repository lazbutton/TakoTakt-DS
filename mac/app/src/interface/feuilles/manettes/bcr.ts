// Ce que la BCR32 montre du morceau, sur son dessin : la piste choisie. Huit colonnes, huit places.
import { reglage, versNorme } from '../../../gen/registre';
import { valeurParmi } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { CADRE } from '../../textes/cadre';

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
    macros: Array.from({ length: 8 }, (_, k) => ({
      nom: son?.macros[k]?.nom || CADRE.dock.macro(k + 1),
      place: versNorme(reglage('macro.valeur'), valeurParmi(son?.macros[k]?.reglages ?? {}, reglage('macro.valeur'))),
    })),
  };
}
