// La carte du morceau (S820) : ses mots, en anglais et en capitales.
export const CARTE = {
  arranger: 'ARRANGE',
  garder: 'KEEP',
  rendre: 'BACK',
  /** Ces sections ne jouent plus tout à fait comme avant : leurs boucles y commencent ailleurs. La place est petite : au bout de
   * la ligne, après SELECT. */
  change: (noms: readonly string[]): string =>
    noms.length === 1 ? `${noms[0] ?? ''}: ITS LOOP MOVED`.toUpperCase() : `${noms.length} SECTIONS: LOOPS MOVED`,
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
