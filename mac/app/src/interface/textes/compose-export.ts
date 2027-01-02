// Ce que la feuille EXPORT dit avant de partir (S811). Ce qui s'estime dit « ABOUT ».
export const COMPOSE_EXPORT = {
  poids: 'SIZE',
  temps: 'TIME TO MAKE',
  force: 'LOUDNESS',
  environ: (x: string): string => `ABOUT ${x}`,
  mo: (x: string): string => `${x} MB`,
  ko: (x: string): string => `${x} KB`,
  s: (x: number): string => `${x} S`,
  min: (x: number): string => `${x} MIN`,
  lufs: (x: string): string => `${x} LUFS`,
  /** Pas d'export d'avant : le temps ne se devine pas. */
  pasDeTemps: 'KNOWN AFTER ONE EXPORT',
  /** Rien n'a joué : l'intensité ne se devine pas. */
  pasJoue: { morceau: 'PLAY THE SONG TO KNOW', boucle: 'PLAY THE LOOP TO KNOW', pistes: 'EACH FILE ITS OWN' },
  entendu: 'AS JUST HEARD',
  partie: (s: number): string => `IN THE ${s} S JUST PLAYED`,
  duFichier: 'MEASURED ON THE FILE',
} as const;
