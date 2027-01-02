// La grille des notes dans COMPO et COMPOSE (S804), en capitales : ce que vaut la sélection, la bande des forces, le bras en
// filigrane, la carte de la phrase.
export const REPERES = {
  /** « 3 NOTES · C#4 TO F#4 · VEL 60-100 » */
  entre: (a: string, b: string): string => (a === b ? a : `${a} TO ${b}`),
  forces: (a: number, b: number): string => (a === b ? `VEL ${a}` : `VEL ${a}-${b}`),
  separe: ' · ',
  force: 'VEL',
  /** Aucun bras derrière ; puis : en remettre un. */
  aucun: 'NONE',
  derriere: 'BEHIND',
  tout: 'SHOW ALL',
} as const;
