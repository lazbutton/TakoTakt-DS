// TakoTakt sur iPhone, debout : les mots de STEPS (S520), ceux que partagent les pas et la grille. En anglais ; ce sont
// les dessins qui les mettent en capitales.
export const PAS = {
  lettres: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'],
  idee: 'IDEA',
  motifAvant: 'previous pattern',
  motifApres: 'next pattern',
  bpm: (n: number): string => `${n} BPM`,
  propose: 'LIKE THIS ?',
  encore: 'AGAIN',
  garder: 'KEEP',
  revenir: 'BACK',
  pas: 'STEPS',
  /** SPREAD (S724) : tant de coups sur tant de pas. */
  etaler: 'SPREAD',
  coups: 'HITS',
  sur: 'OVER',
  /** Garder le son d'un pas : ce que nomme le bouton KEEP, et ce qu'annonce le bocal. */
  garderLeSon: 'keep step sound',
  garde: 'KEPT',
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
    condition: 'When',
  },
  /** « pas.condition » en court, dans sa case, au rang de ses choix ; ceux d'après, « 3:4 », s'écrivent tels quels. */
  conditions: ['ALWAYS', 'FIRST', 'NOT 1ST', 'LAST', 'FILL', 'NO FILL'],
  /** Le dessin du haut quand la case est choisie : ce que le choix veut dire, puis le tour qui passe. */
  tours: {
    seul: [
      'EVERY TURN',
      'THE FIRST TURN ONLY',
      'EVERY TURN BUT THE FIRST',
      'THE LAST TURN ONLY',
      'IN A FILL ONLY',
      'OUTSIDE FILLS ONLY',
    ],
    sur: (le: number, sur: number): string => `TURN ${le} OF EVERY ${sur}`,
    ici: (tour: number, joue: boolean): string => `NOW TURN ${tour}: ${joue ? 'PLAYS' : 'WAITS'}`,
  },
  /** Le degré d'une basse dans son accord, au rang de « pas.degre » : dans sa case, puis sur le pas. */
  degres: ['ROOT', '3RD', '5TH', '7TH', 'OCT', 'LOW 5'],
  degresCourts: ['', '3RD', '5TH', '7TH', 'OCT', 'LO5'],
  /** Les sens de « motif.sens ». */
  ordres: ['UP', 'DOWN', 'BOTH', 'RANDOM', 'CHORD', 'PLAYED'],
  fois: (n: number): string => `X${n}`,
} as const;
