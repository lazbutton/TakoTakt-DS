// La banque dans COMPOSE : une bande étroite entre la grille et le son. On voit ses notes en écoutant chaque son. C'est la même
// banque que la feuille (../../banque/) : ce qu'on y essaie, ce qu'on y cherche, ce qu'on y prend.
import { atelier } from '../../../etat/atelier.svelte';
import { lesKits } from '../../banque/kits';
import { lesSons } from '../../banque/sons';
import { toucheDeLaBanque } from '../../banque/touches';
import { banque } from '../../banque/etat.svelte';
import type { Zone } from '../../page';
import type { Boite } from '../../place';

/** L'air à sa gauche et à sa droite : ses mots en dépassent un peu. */
const AIR = 10;
let noms: Boite | null = null;

/** « b » : sa place ; null : la page n'en a pas, elle est fermée. */
export function laBande(b: Boite | null): readonly Zone[] {
  if (b === null || !banque.enBande) return [];
  const dedans = { ...b, x: b.x + AIR, l: b.l - 2 * AIR };
  const l = atelier.kit ? lesKits(dedans) : lesSons(dedans);
  noms = atelier.kit ? null : (l.at(-1) ?? null);
  return l;
}
export const toucheDeLaBande = (e: KeyboardEvent): boolean => banque.enBande && toucheDeLaBanque(e, noms);
