// TakoTakt Atelier, la batterie : les textes d'un sample posé sur un fût (S322). En anglais. Le processus principal lit
// aussi ceux de sa boîte.
export const EXTENSIONS_DES_SONS = ['wav', 'aif', 'aiff', 'aifc', 'mp3', 'm4a', 'aac', 'flac', 'ogg'] as const;

const cite = (nom: string): string => `“${nom}”`;

export const FUTS_SAMPLE = {
  /** La boîte de dialogue. */
  boite: 'Sounds for your drums: one per line',
  sons: 'Sounds',

  charger: 'Load a sample…',
  /** Sur la ligne, pendant qu'on y tient un fichier. */
  ici: (futs: readonly string[]): string =>
    futs.length < 2 ? `${futs[0] ?? ''} plays this sound` : `${futs.join(', ')} play these sounds`,
  votreSample: 'your sample',

  joue: (fut: string, nom: string): string => `${fut} plays ${cite(nom)}.`,
  jouent: (n: number): string => `${n} drums play your sounds.`,
  coupe: (nom: string): string => `Only the first four seconds of ${cite(nom)} are kept.`,
  deTrop: (n: number): string => `${n === 1 ? 'One sound' : `${n} sounds`} left out: there are eight drums.`,
  refuses: {
    lourd: (nom: string): string => `${cite(nom)} is too big for a drum hit.`,
    vide: (nom: string): string => `${cite(nom)} is empty.`,
    illisible: (nom: string): string => `${cite(nom)} is not a sound this app can read.`,
    muet: (nom: string): string => `${cite(nom)} is silent.`,
  },
  nonLu: 'This sound could not be read.',
  tropGros: 'This sound is too big for a drum hit.',
  tropLourd: 'This song has no room left for more samples. Free a drum, or use a shorter sound.',

  onde: 'Your sample',
  debut: 'Start of the sample',
  fin: 'End of the sample',
  envers: 'Reverse',
  enversDit: 'Reverse: play it backwards',
  ms: (n: number): string => (n >= 1000 ? `${(n / 1000).toFixed(2)} s` : `${Math.round(n)} ms`),
} as const;

export const AIDE = {
  'futs-sample-charger': 'Load a sample · click: choose a sound file · or drop it on a line',
  'futs-sample-bord': 'Start and end · drag: trim the sample · double-click: the whole of it',
  'futs-sample-envers': 'Reverse · click: play the sample backwards',
} as const satisfies Record<string, string>;
