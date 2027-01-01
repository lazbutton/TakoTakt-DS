// Le drapeau du point de retour (S724) : le même dans la charnière de l'iPhone et dans la barre du Mac.
import { atelier } from '../etat/atelier.svelte';
import type { Toile } from './toile';
import { BLANC, CLAIR, FAIBLE, trait } from './traits';

/** Éteint : pas de point. Clair : posé, le morceau n'en a pas bougé. Blanc : un toucher y ramène. « x », « m » : son mât
 * et son milieu. */
export function drapeau(E: Toile, x: number, m: number): void {
  const pose = atelier.point !== null;
  const n = !pose ? FAIBLE : atelier.retour !== null ? BLANC : CLAIR;
  trait(E, [[x - 4, m + 6], [x - 4, m - 6], [x + 6, m - 3], [x - 4, m]], n); // prettier-ignore
  if (pose) for (const d of [-4.5, -3, -1.5]) trait(E, [[x - 4, m + d], [x + (d === -3 ? 4 : 1), m + d]], n); // prettier-ignore
}
