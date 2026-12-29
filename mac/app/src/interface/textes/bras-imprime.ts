// Les bras du Mac sur l'iPhone : ce qu'on en entend, en deux ou trois mots. Ceux du Mac quand il les a (bureau-greffons.ts).
// En anglais ; les dessins les mettent en capitales. « Plug-in », jamais l'autre mot : c'est une marque.
export const IMPRIME = {
  /** Sous le nom du bras. */
  cas: {
    imprime: 'PRINTED',
    vieilli: 'PRINTED, CHANGED',
    notes: 'OWN SOUND',
    lettre: 'OWN SOUND',
    sans: 'NO PLUG-IN',
  },
  /** Le geste qu'on vient de faire ne s'y entend pas. */
  muet: 'PRINTED: NOT HEARD',
  /** Les annonces : un grand mot, une ligne de seize lettres. */
  annonces: {
    muet: ['PRINTED', 'TAP: OWN SOUND'],
    notes: ['NEW NOTES', 'NOW ITS OWN SOUND'],
    lettre: ['NO PRINT', 'NOW ITS OWN SOUND'],
    tempo: ['NEW TEMPO', 'THE PRINT CHOPS'],
    parti: ['PLUG-IN OUT', 'UNDO TO KEEP IT'],
  },
  /** Dans MORE : jouer ses voix, plus l'impression. */
  sortir: ['OWN SOUND', 'DROP THE PRINT'],
} as const;
