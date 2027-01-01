// TakoTakt sur iPhone, debout : les mots de LOOP (S534). En anglais ; ce sont les dessins qui les mettent en capitales.
const barres = (n: number): string => (n === 1 ? '1 BAR' : `${n} BARS`);
export const BOUCLE = {
  attraper: 'CATCH',
  /** Ce que prendrait CATCH : combien, et de qui quand ce n'est pas de tout. */
  quoi: (n: number, place: number | null): string =>
    place === null ? `LAST ${barres(n)}` : `${barres(n)} OF #${place}`,
  /** Ses deux choix : le mot, et ce qu'il dit dessous. */
  dure: (n: number): string => barres(n),
  derniere: 'LAST',
  tout: 'ALL',
  bras: (place: number): string => `TRACK ${place}`,
  dOu: 'FROM',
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
  mesures: (n: number): string => barres(n),
} as const;
