// Tout le son, dans COMPOSE, à la place des notes (S825), en capitales : ce que chaque étape dit d'elle.
export const SON = {
  /** Une étape éteinte. */
  eteinte: 'OFF',
  /** L'attaque et la relâche, devant leurs temps. */
  attaque: 'A',
  relache: 'R',
  mesures: (n: number): string => `${n} ${n === 1 ? 'BAR' : 'BARS'}`,
  /** Rendre leur place aux notes : au bout de la chaîne, et là où ALL SETTINGS l'a ouvert. */
  notes: 'NOTES',
  retour: 'BACK TO THE NOTES',
} as const;
