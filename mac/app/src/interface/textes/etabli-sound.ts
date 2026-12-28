// TakoTakt Atelier, l'établi : les textes de SOUND (S420 à S422), le fil des étapes et les étapes d'un instrument
// jusqu'à SHAPE. En anglais ; les dessins mettent les mots en capitales. Une étape d'une autre fiche a les siens.

/** Les étapes, par leur nom de dossier (etabli/sections/sound/etapes.ts). */
export const ETAPES_DU_SON = {
  pick: 'Pick',
  source: 'Source',
  tone: 'Tone',
  shape: 'Shape',
  motion: 'Motion',
  effects: 'Effects',
  kit: 'Kit',
  hit: 'Hit',
  sample: 'Sample',
  feel: 'Feel',
} as const;

export const ETABLI_SOUND = {
  sansPiste: 'No track',
  varier: 'Vary',
  comparer: 'Compare',
  garder: 'Keep',
  /** Ce que dit le dessin quand un son est gardé. */
  garde: 'KEPT',
  dire: {
    avant: 'Previous sound',
    apres: 'Next sound',
    tous: (nom: string): string => `${nom}, all sounds`,
    comparer: 'Hold to hear the sound before',
    garder: 'Keep this sound',
    varier: 'Another version of this sound',
    /** Un onglet dont on a touché un réglage. */
    touche: (etape: string): string => `${etape}, changed`,
  },
} as const;

export const ETABLI_PICK = {
  /** Les neuf constellations, dans l'ordre et sous les noms du dessin. */
  familles: ['Pads', 'Basses', 'Keys', 'Leads', 'Bells', 'Perc', 'FX', 'Textures', 'Voices'],
  tous: 'All names',
  fermer: 'Close',
  elle: 'She plays',
  dire: { familles: 'Families', sons: 'Sounds', pages: 'Pages', page: (n: number): string => `Page ${n}` },
} as const;

export const ETABLI_SOURCE = { oscs: ['Osc 1', 'Osc 2', 'Osc 3'], table: 'Table', accord: 'Tune' } as const;

export const ETABLI_TONE = { filtres: ['Filter 1', 'Filter 2'], corps: 'Body' } as const;

export const ETABLI_SHAPE = { enveloppes: ['Amp', 'Filter', 'Mod'], voix: 'Voice' } as const;
