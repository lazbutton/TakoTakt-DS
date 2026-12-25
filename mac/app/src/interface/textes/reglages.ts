// TakoTakt Atelier : les textes des réglages de l'app (S27).

export const REGLAGES = {
  titre: 'Settings',
  fermer: 'Close',
  onglets: ['Audio', 'Keyboards', 'Shortcuts', 'About'],
  son: {
    sortie: 'Output',
    systeme: 'System default',
    debranchee: 'unplugged',
    frequence: 'Sample rate',
    bloc: 'Buffer size',
    carte: 'Device default',
    echantillons: (n: number) => `${n} samples`,
    enCours: (nom: string, frequence: string, bloc: string) => `In use: ${nom} · ${frequence} · ${bloc}`,
    refusee: 'This output won’t open: the previous one stays.',
    sansMoteur: 'No engine: outputs will come with it.',
  },
  raccourcis: {
    commandes: 'Commands',
    jouer: 'Play',
    touches: [
      ['Space', 'Play or stop'],
      ['Middle row', 'White keys, or a kit’s drums'],
      ['Top row', 'Black keys'],
      ['W and X (French keyboard)', 'Octave down, up'],
    ],
  },
  apropos: {
    app: 'TakoTakt Atelier',
    version: (v: string) => `Version ${v}`,
    travail: 'Development build',
    moteur: (v: string) => `Engine ${v}`,
    sansMoteur: 'No engine',
    licences: 'What the app includes',
  },
} as const;
