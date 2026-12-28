// Les pistes, le plan et les annonces de l'établi (S414), en anglais.

export const PISTES = {
  titre: 'TRACKS',
  fermer: 'CLOSE',
  fermerDit: 'Close',
  choisir: 'Add a track',
  ajouter: (nom: string): string => `Add ${nom}`,
  dupliquer: 'DUPLICATE',
  dupliquerDit: (nom: string): string => `Duplicate ${nom}`,
  retirer: 'REMOVE',
  retirerDit: (nom: string): string => `Remove ${nom}`,
  plus: 'Add or remove a track',
} as const;

/** Les huit instruments de la feuille, dans l'ordre de ses vignettes. « nom » est aussi celui que prend la piste quand
 * sa sorte n'en donne pas un à elle. */
export const INSTRUMENTS = {
  accords: 'Chords',
  basse: 'Bass',
  arpege: 'Arp',
  melodie: 'Melody',
  batterie: 'Drums',
  cordes: 'Strings',
  voix: 'Voice',
  samples: 'Samples',
} as const;

export const PLAN = {
  titre: 'EVERY PAGE',
  dit: 'Every page',
  section: (section: string): string => section,
  page: (section: string, nom: string): string => `${section}, ${nom}`,
} as const;
