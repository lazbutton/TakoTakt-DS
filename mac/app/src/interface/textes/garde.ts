// TakoTakt Atelier : ce qu'on dit quand le garde-fou du moteur a joué (S49 ; le message son_ecarte).

export const GARDE = {
  /** La tranche, puis ce qu'on vient d'entendre. Le son est déjà revenu : rien n'est à refaire. */
  ecarte: (tranche: string) => `${tranche} : un défaut de calcul a coupé le son un instant`,
} as const;
