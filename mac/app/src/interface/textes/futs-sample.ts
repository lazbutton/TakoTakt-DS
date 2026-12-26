// TakoTakt Atelier, la batterie : les textes d'un fichier de son posé sur une ligne (S322).

const suite = (noms: readonly string[]): string =>
  noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} and ${noms.at(-1) ?? ''}`;

export const FUTS_SAMPLE = {
  /** Sous le nom du son. */
  dessous: 'your sample',
  /** Sur la ligne, tant que le fichier est au-dessus. */
  joue: (futs: readonly string[]): string =>
    futs.length === 1 ? `${futs[0] ?? ''} plays this sound` : `${suite(futs)} play these sounds`,

  /** Le menu du son. */
  menu: (nom: string): string => `${nom}: load a sample`,
  charger: 'Load a sample…',
  entier: 'Use the whole sample',

  onde: 'Your sample',
  debut: 'Start',
  fin: 'End',
  envers: 'Reverse',
  enversDit: 'Play it backwards',
  ms: (n: number): string => (n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(2)} s`),
  borne: (pourCent: number, ms: number): string => `${Math.round(pourCent)}%, ${FUTS_SAMPLE.ms(ms)}`,

  // Ce qui ne va pas, et ce qu'on a ôté.
  pasDuSon: (nom: string): string => `“${nom}” is not a sound Atelier can read. Try a WAV, AIFF, MP3, M4A or FLAC.`,
  vide: (nom: string): string => `“${nom}” is silent.`,
  tropGros: (nom: string): string => `“${nom}” is too big. A sample is four seconds at most.`,
  coupe: (nom: string): string => `“${nom}” was cut after four seconds.`,
  deTrop: (n: number): string => (n === 1 ? 'One file had no drum left.' : `${n} files had no drum left.`),
  lourd: 'This song holds too many samples. Shorten or remove one first.',
} as const;

export const AIDE = {
  'futs-son': 'Sound · click: load a sample from your Mac',
  'futs-sample': 'Your sample · drag an edge: start or end · arrows: one step',
  'futs-sample-envers': 'Reverse · click: forwards or backwards',
} as const satisfies Record<string, string>;
