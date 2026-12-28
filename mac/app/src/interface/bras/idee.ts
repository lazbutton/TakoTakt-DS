// IDEA : ce que la pieuvre propose pour un bras. BOUCHON, que S522 remplace : jamais possible, le mot est éteint.
// Ce qu'on entend sans l'avoir écrit est dans enAttente (etabli/sections/compose/attente.svelte.ts).
export const idee = {
  /** A-t-elle quelque chose à proposer pour cette piste ? */
  possible: (tranche: number): boolean => tranche < 0,
  /** Le fait entendre, ou une autre idée à la place de la précédente. */
  demander: (tranche: number): void => void tranche,
};
