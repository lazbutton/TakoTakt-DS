// TakoTakt sur iPhone, debout : les mots de FILES, les sons à soi (S710). En anglais, tels qu'ils se dessinent.
export const FICHIERS = {
  /** Dans la liste des sons, la dixième famille ; sous un fût, le troisième rayon ; dans la feuille d'un bras de plus. */
  ouvrir: 'FILES',
  rayons: { sample: 'SAMPLES', boucle: 'LOOPS', lab: 'LAB' },
  importer: 'IMPORT',
  /** On allume l'un, puis on touche un nom : le fichier se découpe à ses coups ; ou plusieurs font un seul instrument. */
  decouper: 'CHOP',
  touches: 'KEYS',
  prendre: (n: number): string => (n === 0 ? 'PICK FILES' : `TAKE ${n}`),
  tranches: (n: number): string => (n === 1 ? '1 SLICE' : `${n} SLICES`),
  lab: 'OPEN LAB',
  fini: 'DONE',
  /** Un rayon où il n'y a rien. */
  vide: { sample: 'NO SAMPLES YET', boucle: 'NO LOOPS YET', lab: 'NO SOUNDS YET' },
  enCours: 'READING',
  mesures: (n: number): string => (n === 1 ? '1 BAR' : `${n} BARS`),
  bpm: (n: number): string => `${Math.round(n)} BPM`,
  secondes: (s: number): string => `${s < 10 ? s.toFixed(1) : String(Math.round(s))} S`,
  /** Pourquoi rien n'est venu : deux mots, sur le dessin de la pieuvre qui trébuche. */
  rate: {
    pas_du_son: 'NOT A SOUND',
    vide: 'SILENT',
    trop_gros: 'TOO BIG',
    pistes: 'NO TRACK LEFT',
    poids: 'SONG IS FULL',
    fichier: 'CANNOT READ',
    lab: 'NO LAB HERE',
    sans_sample: 'NO SAMPLE IN IT',
  },
  /** Ce qu'on a coupé d'un fichier trop long. */
  coupe: (s: number): string => `CUT AT ${s} S`,
} as const;
