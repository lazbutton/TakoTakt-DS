// Les lois de la carte, sans écran : où sont ses colonnes, ce que chaque case montre d'un motif, où l'on coupe une section, où
// tombe celle qu'on range.
import { colonnes } from '../place';

// --- Les colonnes -----------------------------------------------------------------------------------------------------

/** Après la dernière section : le « + », puis ARRANGE. Ce qu'il leur faut ; et une section au plus étroit (place.ts). */
export const APRES = 72;
const ETROITE = 22;
/** L'air à droite de chaque colonne. */
const AIR = 8;

export interface Colonne {
  readonly x: number;
  /** Jusqu'à la suivante. */
  readonly l: number;
  /** Ce qui s'y dessine : l'air en moins. */
  readonly w: number;
}
/** Les colonnes de la carte, de ses noms et de la ligne HARMONY, dans « l » unités : elles laissent au bout de quoi ajouter
 * une section et en proposer. Seize sections prennent tout : il n'y a plus rien à ajouter. */
export function colonnesDeLaCarte(mesures: readonly number[], l: number): readonly Colonne[] {
  const apres = Math.min(Math.max(l - ETROITE * mesures.length, 0), APRES);
  return colonnes(mesures, l - apres).map((c) => ({ ...c, w: c.l - Math.min(AIR, c.l / 6) }));
}
