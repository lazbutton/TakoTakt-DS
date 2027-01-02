// Les accords de COMPOSE (S822) : la règle au-dessus de la grille, l'accord ouvert sur place, la ligne HARMONY. En capitales.
export const ACCORDS = {
  harmonie: 'HARMONY',
  couper: 'SPLIT',
  seulement: (nom: string): string => `ONLY IN ${nom}`,
  aussi: (noms: string): string => `ALSO IN ${noms}`,
  autres: (n: number): string => `${n} OTHERS`,
  aPart: (nom: string): string => `${nom} HAS ITS OWN CHORDS NOW`,
  prend: (nom: string, de: string): string => `${nom} PLAYS THE CHORDS OF ${de}`,
  deja: (a: string, b: string): string => `${a} AND ${b} ALREADY SHARE THEIR CHORDS`,
  tropCourt: 'ONE BEAT IS THE SHORTEST CHORD',
  seize: 'SIXTEEN CHORDS IS THE MOST',
} as const;
