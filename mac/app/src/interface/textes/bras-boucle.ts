// TakoTakt sur iPhone, debout : les mots de LOOP (S534). En anglais ; ce sont les dessins qui les mettent en capitales.
export const BOUCLE = {
  attraper: 'CATCH',
  quoi: 'LAST 2 BARS',
  /** Pourquoi elle n'est pas là, ou ce qu'elle attend : deux mots, à la place de « quoi ». */
  mots: {
    arret: 'PRESS PLAY',
    tot: 'LISTENING',
    lent: 'TOO SLOW',
    pistes: 'NO TRACK LEFT',
    poids: 'SONG IS FULL',
    rate: 'TRY AGAIN',
  },
  /** Deux fois moins vite, deux fois plus. */
  lent: '/2',
  vite: 'X2',
  /** D'où elle part dans son fichier, en doubles croches. */
  depart: 'START',
  doubles: (n: number): string => `${n}/16`,
  /** Remettre ses tranches au tempo du morceau. */
  recaler: 'FIT',
  auTempo: (bpm: number): string => `TO ${Math.round(bpm)} BPM`,
  melanger: 'SHUFFLE',
  tranches: 'SLICES',
  /** Le groupe de SOUND. */
  groupe: 'LOOP',
  cases: { tranche: 'Slice', hauteur: 'Pitch', sens: 'Way', volume: 'Volume', pano: 'Pan' },
  /** « fut_echantillon.sens ». */
  sens: ['FORWARD', 'BACK'],
  /** Ce qu'annonce la pieuvre. */
  prise: 'CAPTURED',
  mesures: '2 BARS',
} as const;
