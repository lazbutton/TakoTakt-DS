// La grille de COMPO sur le Mac (S610), en capitales. Les réglages d'un pas et les degrés d'une basse sont ceux de
// l'iPhone (bras-pas.ts) : le même mot partout pour la même chose.
export const GRILLE = {
  mesures: 'BARS',
  choisir: 'SELECT',
  coller: 'PASTE',
  copier: 'COPY',
  couper: 'CUT',
  doubler: 'DOUBLE',
  effacer: 'DELETE',
  fini: 'DONE',
  notes: (n: number): string => `${n} ${n === 1 ? 'NOTE' : 'NOTES'}`,
  pas: (n: number): string => `${n} ${n === 1 ? 'STEP' : 'STEPS'}`,
  coups: (n: number): string => `${n} ${n === 1 ? 'HIT' : 'HITS'}`,
  ecrire: 'CLICK TO WRITE',
  tranche: 'SLICE',
  elan: 'Ramp',
  /** ROOT, quand la place manque. */
  tonique: '1ST',
  /** Les degrés d'une basse, au rang de « pas.degre ». */
  degres: ['ROOT', '3RD', '5TH', '7TH', 'OCTAVE', 'LOW 5'],
} as const;
