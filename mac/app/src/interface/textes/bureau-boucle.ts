// LOOP sur le Mac (S614), en capitales : ce qui n'est pas déjà dans les mots de l'iPhone (bras-boucle.ts).
export const BOUCLE = {
  mesures: (n: number): string => (n === 1 ? '1 BAR' : `${n} BARS`),
} as const;
