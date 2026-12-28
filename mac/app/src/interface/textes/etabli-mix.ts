// TakoTakt Atelier, l'établi : les textes de MIX (S440).
export const ETABLI_MIX = {
  pistes: ['Tracks 1-4', 'Tracks 5-8'],
  espace: 'Space',
  toutes: 'All tracks',
  general: 'Master',
  retours: { echo: 'Echo', reverbe: 'Reverb' },
  /** Un retour sans son effet : l'app propose de le poser. */
  poser: 'Add',
  poserDit: { echo: 'Add an echo', reverbe: 'Add a reverb' },
  /** Le mot qui ouvre la chaîne d'effets d'une sortie, et celui qui en revient. */
  chaine: 'Chain',
  chaineDit: { general: 'Master chain', echo: 'Echo chain', reverbe: 'Reverb chain' },
  retour: 'Back',
} as const;
