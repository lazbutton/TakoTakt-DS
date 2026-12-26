// TakoTakt Atelier, la batterie : les textes du mixage des fûts (S324). Le nom d'une molette, M et S sont ceux des tranches
// des pistes (mixer.ts, modes.ts) ; le nom d'un fût, futs.ts.

export const FUTS_MIXAGE = {
  /** « Tracks | Drums », en tête du mixage quand la piste choisie est un kit. */
  quoi: 'Mix the tracks, or the drums of this kit',
  futs: 'Drums',
  lesHuit: (kit: string) => `the eight drums of ${kit}`,
  choisir: (fut: string) => `Select ${fut}`,
  niveau: (fut: string) => `${fut} meter`,
  kit: 'Kit',
  colle: 'Glue',
  salir: 'Drive',
  volumeDuKit: 'Kit volume',
  db: (db: number) => (Number.isFinite(db) ? db.toFixed(1).replace('-', '\u2212') : 'off'),
} as const;

export const AIDE = {
  'futs-tranche': 'Drum · click: select it, its knobs come to the right',
  'futs-mixage-colle': 'Glue · drag: squeeze the eight drums together',
} as const satisfies Record<string, string>;
