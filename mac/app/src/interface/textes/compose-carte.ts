// La carte du morceau (S820) : ses mots, en anglais et en capitales.
export const CARTE = {
  arranger: 'ARRANGE',
  garder: 'KEEP',
  rendre: 'BACK',
  /** La section d'où part ce qu'ARRANGE propose. */
  de: (nom: string): string => `FROM ${nom}`,
  menu: {
    dupliquer: 'DUPLICATE',
    renommer: 'RENAME',
    couper: (mesure: number): string => `CUT HERE · BAR ${mesure}`,
    moitie: 'HALF AS LONG',
    double: 'TWICE AS LONG',
    retirer: 'REMOVE SECTION',
    jouer: 'PLAY HERE',
    taire: 'SILENCE HERE',
  },
} as const;
