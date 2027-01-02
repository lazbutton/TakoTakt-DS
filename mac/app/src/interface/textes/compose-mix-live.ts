// MIX et LIVE plus lisibles (S810) : les mots neufs. En anglais ; ce sont les dessins qui les mettent en capitales.
export const MIX_LIVE = {
  /** La scène qui vient : dans tant de mesures, celle qui joue comprise. */
  vient: (nom: string, n: number): string => `${nom} IN ${n} ${n === 1 ? 'BAR' : 'BARS'}`,
  /** Quand on ne sait pas encore dans combien. */
  ensuite: (nom: string): string => `${nom} NEXT`,
  /** REC écrit dans un motif lancé à la main : les sections qui le jouent. */
  change: (noms: string): string => `CHANGES ${noms}`,
  /** Le point rouge : il s'éteint au clic. */
  sature: 'saturation',
} as const;
