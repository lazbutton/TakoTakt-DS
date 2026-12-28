// TakoTakt sur iPhone, debout : les mots de STEPS (S520), ceux que partagent les pas et la grille. En anglais ; ce sont
// les dessins qui les mettent en capitales.
export const PAS = {
  lettres: ['A', 'B', 'C', 'D'],
  idee: 'IDEA',
  propose: 'LIKE THIS ?',
  encore: 'AGAIN',
  garder: 'KEEP',
  revenir: 'BACK',
  pas: 'STEPS',
  /** Ce qu'annonce la pieuvre quand on vide, quand on recopie : « BAR B ». */
  mesure: (lettre: string): string => `BAR ${lettre}`,
  cases: {
    velocite: 'Vel',
    duree: 'Length',
    decalage: 'Nudge',
    chance: 'Chance',
    roulement: 'Roll',
    egrenage: 'Strum',
    octave: 'Octave',
    note: 'Note',
    glisse: 'Glide',
    ordre: 'Order',
    etendue: 'Range',
    vitesse: 'Rate',
  },
  /** Le degré d'une basse dans son accord, au rang de « pas.degre » : dans sa case, puis sur le pas. */
  degres: ['ROOT', '3RD', '5TH', '7TH', 'OCT', 'LOW 5'],
  degresCourts: ['', '3RD', '5TH', '7TH', 'OCT', 'LO5'],
  /** Les sens de « motif.sens ». */
  ordres: ['UP', 'DOWN', 'BOTH', 'RANDOM', 'CHORD', 'PLAYED'],
  fois: (n: number): string => `X${n}`,
} as const;
