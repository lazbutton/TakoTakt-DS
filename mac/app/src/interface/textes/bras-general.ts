// Le général debout (la feuille MASTER de MIX) : ce qui sort, et les deux retours. En anglais ; les dessins les mettent en
// capitales.
export const GENERAL = {
  /** Le mot qui l'ouvre, sous les tranches de MIX. */
  ouvrir: 'MASTER',
  sorties: { general: 'MASTER', echo: 'ECHO', reverbe: 'REVERB' },
  cases: { volume: 'Volume', plafond: 'Ceiling', echo: 'Echo', reverbe: 'Reverb', niveau: 'Level' },
  couper: 'MUTE',
  seule: 'SOLO',
  /** Un retour qui a perdu son effet. */
  poser: { echo: 'ADD ECHO', reverbe: 'ADD REVERB' },
  fini: 'DONE',
} as const;
