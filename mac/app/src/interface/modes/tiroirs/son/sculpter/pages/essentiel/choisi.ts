// L'effet que montre la rangée d'effets de L'essentiel. Effets.svelte pose, déplace et retire sans le dire : on le suit
// d'une chaîne à la suivante. Sans Svelte : essais/unitaires/simple-sculpter.test.ts.
import type { Chaine } from '../effets/chaine';

/** L'emplacement à montrer : le choisi ; vide, le dernier effet posé avant lui, sinon le premier après. null : aucun. */
export function montre(c: Chaine, choisi: number): number | null {
  if (c[choisi]) return choisi;
  const avant = c.slice(0, choisi).findLastIndex((e) => e !== null);
  const i = avant >= 0 ? avant : c.findIndex((e) => e !== null);
  return i < 0 ? null : i;
}

/** Le choisi, d'une chaîne à la suivante : l'effet qu'on vient de poser, sinon le même, là où il est passé. */
export function suivre(avant: Chaine, apres: Chaine, choisi: number): number {
  const neufs = apres.flatMap((e, i) => (e !== null && !avant[i] && !avant.includes(e) ? [i] : []));
  if (neufs.length === 1 && neufs[0] !== undefined) return neufs[0];
  const tenu = avant[choisi] ?? null;
  const la = tenu === null ? -1 : apres.indexOf(tenu);
  return la < 0 ? choisi : la;
}
