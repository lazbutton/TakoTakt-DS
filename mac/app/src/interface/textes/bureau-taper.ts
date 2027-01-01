// Taper une valeur sur le Mac : ce que dit le champ sous le nombre.
export const TAPER = {
  bornes: (de: string, a: string): string => `${de} TO ${a}`,
} as const;
