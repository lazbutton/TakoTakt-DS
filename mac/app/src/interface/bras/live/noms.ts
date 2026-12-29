// Les noms des bras, d'une colonne à l'autre : une taille pour tous, celle du plus long, comme au rail (../cadre.ts).
import { nomDeLaPiste } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { court } from '../../pupitre/ecrans/lettres.js';
import { coupe, largeurMot } from '../traits';

/** Une colonne, et où commence la première ; la place d'un nom. */
export const [COLONNE, MARGE, NOM] = [31, 4, 29];
export function nomsDesBras(): { readonly noms: readonly string[]; readonly z: number } {
  const noms = atelier.places.map((t) => court(nomDeLaPiste(atelier.projet, t)));
  const z = Math.min(1.32, Math.max(0.96, NOM / Math.max(...noms.map((x) => largeurMot(x, 1)), 1)));
  return { noms: noms.map((x) => coupe(x, NOM, z)), z };
}
