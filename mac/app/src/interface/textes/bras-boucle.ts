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
