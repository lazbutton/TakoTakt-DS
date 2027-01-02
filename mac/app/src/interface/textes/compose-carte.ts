// La carte du morceau (S820) : ses mots, en anglais et en capitales.
export const CARTE = {
  arranger: 'ARRANGE',
  garder: 'KEEP',
  rendre: 'BACK',
  /** Ces sections ne jouent plus tout à fait comme avant : leurs boucles y commencent ailleurs. */
  change: (noms: readonly string[]): string =>
    noms.length === 1
      ? `${noms[0] ?? ''} NOW STARTS ELSEWHERE IN ITS LOOP`.toUpperCase()
      : `${noms.length} SECTIONS NOW START ELSEWHERE IN THEIR LOOP`,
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
