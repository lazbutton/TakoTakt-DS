// TakoTakt Atelier : les textes des pages « La source » et « Les filtres » de Sculpter (S77).

const NOMBRES_EN_MOTS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'] as const;

export const SOURCE = {
  source: 'Source',
  filtres: 'Filters and their envelopes',
  osc: {
    titre: (n: number) => `Osc ${n}`,
    dessin: (n: number) => `Oscillator ${n} wave`,
    table: (n: number) => `Oscillator ${n} wavetable, in relief`,
    /** Dans le note d'une rangée. */
    coupe: 'off',
    porteur: 'the FM carrier',
    ondes: ['Saw', 'Square', 'Triangle', 'Sine', 'Noise', 'Table'],
    /** Les huit tables, avec leur article : « Une table : les voyelles ». */
    tables: ['vowels', 'glass', 'shapes', 'harmonics', 'resonance', 'organ', 'pulse', 'bell'],
    uneTable: (nom: string) => `A table: ${nom}`,
    voix: (onde: string, n: number) => `${onde}, ${NOMBRES_EN_MOTS[n - 1] ?? n} voice${n > 1 ? 's' : ''}`,
    octave: (onde: string, octaves: number) =>
      `${onde}, ${NOMBRES_EN_MOTS[Math.abs(octaves) - 1] ?? Math.abs(octaves)} octave${Math.abs(octaves) > 1 ? 's' : ''} ${
        octaves > 0 ? 'up' : 'down'
      }`,
    demiTons: (onde: string, n: number) =>
      `${onde}, ${Math.abs(n)} semitone${Math.abs(n) > 1 ? 's' : ''} ${n > 0 ? 'up' : 'down'}`,
    /** Les noms qui s'écrivent autrement que dans le registre. */
    noms: { demi_tons: 'Semi' },
    eteint: (n: number) => `Oscillator ${n} is off`,
    seul: (n: number) => `One voice only: oscillator ${n} unison is “Off”`,
    enVoix: 'In “Voices” unison, the stereo is oscillator 1’s',
    enFm: 'In FM, the first oscillator is a sine, unless it is a table',
    sample: (nom: string) => `sample ${nom}`,
    dessinSample: (nom: string) => `The sample ${nom}`,
    auSample: 'This track plays its sample instead of a wave',
  },

  melange: {
    titre: 'Mix',
    note: 'what each weighs',
    dessin: 'Mix harmonics',
    noms: {
      bruit_sorte: 'Noise: type',
      bruit_frequence: 'Noise: band',
      sub_octave: 'Sub: octave',
      sub_onde: 'Sub: wave',
      unisson: 'Unison',
      glisse_loi: 'Glide: law',
      fm: 'FM',
    } as Readonly<Record<string, string>>,
    /** Ce que l'unisson empile, en un mot : « Oscillateurs » ne tient pas dans une cellule. */
    unissons: ['Osc.', 'Voices'],
    sansBruit: 'No noise: its level is 0 and no oscillator is on Noise',
    pasEnBande: 'Needs noise, of type “Band”',
    sansSub: 'The sub oscillator is at 0',
    seul: 'Nothing to stack: oscillator 1 unison is “Off”',
    sansGlisse: 'No glide: its time is “Off”',
  },

  filtre: {
    titre: (n: number) => `Filter ${n}`,
    /** Ce que fait chaque type, dans l'ordre du registre. */
    types: [
      '12 dB low-pass',
      '24 dB low-pass',
      'high-pass',
      'band-pass',
      'notch',
      'a comb',
      'a formant: a vowel',
      'DS low-pass',
      'DS band-pass',
      'DS high-pass',
      'a mouth: a, o, u',
    ],
    coupe: 'off',
    eteint: (n: number) => `Filter ${n} is off`,
    env: 'Env.',
    vers: 'To',
    /** Le routage : le filtre 1 va dans le 2 (en série), ou chacun à la sortie (en parallèle). */
    routage: ['Filter 2', 'Output'],
  },

  enveloppe: {
    titre: 'Envelope',
    volume: 'for volume',
    filtre: 'for filter',
    maintien: 'Sustain',
    courbeAttaque: 'Att. curve',
    ampli: { volume: 'Volume', pano: 'Pan', velocite: 'Velo', molette: 'Wheel' } as Readonly<Record<string, string>>,
    sansSuite: 'Nothing follows this envelope: “Env.” is 0 on both filters, and no route starts from it',
  },
} as const;
