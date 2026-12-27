// TakoTakt Atelier : les textes de l'écran Son (S20) et ceux de la barre du son. Un réglage, un
// choix portent déjà leur nom dans le registre.

export const SON = {
  ecran: 'Track sound',
  fil: {
    nom: 'Signal path',
    oscillateurs: 'Oscillators',
    melange: 'Mix',
    filtres: 'Filters',
    ampli: 'Amp',
    effets: 'Effects',
    sortie: 'Output',
    serie: 'in series',
    parallele: 'in parallel',
    sansFiltre: 'off',
    /** Ce qu'un bouton du fil ouvre : le module de cet étage, l'onglet Effets, le mixage. */
    aller: (etage: string) => `${etage}: go to its settings`,
    coteDs: 'The DS plays this sound: these settings aren’t heard',
    silence: '−∞',
  },
  osc: {
    /** Les formes, en entier : le registre les abrège pour ses cellules. */
    formes: ['Saw', 'Square', 'Triangle', 'Sine', 'Noise', 'Table'],
    dessin: (osc: string) => `${osc}: its wave`,
    onde: (osc: string) => `${osc}: waveform`,
    table: (osc: string) => `${osc}: wavetable`,
    plus: (osc: string) => `${osc}: phase, stereo and other settings`,
    moins: (osc: string) => `${osc}: main settings`,
  },
  melange: {
    titre: 'Mix',
    plus: 'Mix: noise, sub oscillator and amp',
    suite: 'Mix: what unison stacks, and glide',
    moins: 'Mix: levels',
    glisse: 'Glide: a note going up an octave',
  },
  filtres: {
    titre: 'Filters',
    routage: 'How the two filters chain',
    allumer: (n: number) => `Filter ${n}: on or off`,
    coupure: (n: number) => `Filter ${n} cutoff`,
    voyelle: (n: number) => `Filter ${n} vowel`,
    plus: 'Filters: filter 1 mix, filter 2 drive',
    moins: 'Filters: main settings',
  },
  enveloppes: {
    titre: 'Envelopes',
    choisir: 'Envelope being set',
    courbeAttaque: 'Attack curve',
    forme: 'The envelope and its points',
  },
  lfo: {
    titre: 'LFO',
    choisir: 'LFO shown',
    vers: 'To',
    aucun: 'None',
  },
} as const;
