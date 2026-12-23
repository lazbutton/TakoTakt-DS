// TakoTakt Atelier : ce qu'on dit quand le garde-fou du moteur a joué (S49 ; le message son_ecarte).

export const GARDE = {
  /** La tranche, puis ce qui s'est passé : on l'a entendu, et rien n'est à refaire. */
  ecarte: (tranche: string) =>
    `${tranche} : un défaut de calcul a coupé le son un instant, il a repris. Le projet n’y est pour rien.`,
} as const;
