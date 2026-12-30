// TakoTakt Atelier : les textes des pages Mouvement et Effets de Sculpter (S78). Un réglage, un choix, un effet portent
// déjà leur nom dans le registre ; on ne redit ici que ce qui s'écrit autrement. Les mots des anciens écrans Modulation
// et Effets viennent de leurs fichiers (textes/modulation.ts, textes/effets.ts).

export const MOUVEMENT = {
  nom: 'Motion',
  lfo: {
    /** « LFO 1 ». */
    nom: (n: number) => `LFO ${n}`,
    autre: 'The third LFO shown',
    /** Sync : libre, calé sur le tempo, ou libre et seize fois plus vite. */
    allures: ['Off', 'On', 'Fast'],
    note: {
      libre: 'free',
      tempo: 'tempo',
      lent: 'slow',
      rapide: 'fast',
      dessine: 'drawn',
      hasard: 'random',
    },
    /** Le huitième réglage : le sens de tous les fils qui partent de ce LFO. */
    sens: {
      nom: 'Polarity',
      choix: ['+', '±'],
      mixte: 'mixed',
      sansFil: '—',
      pourquoi: 'No route starts from this LFO',
    },
  },
  enveloppe: {
    /** Les enveloppes et le suiveur, dans l'ordre du menu. */
    noms: { env_mod: 'Envelope', env_filtre: 'Filter env.', env_ampli: 'Amp env.', suiveur: 'Follower' },
    notes: {
      env_mod: 'once per note',
      env_filtre: 'the filter’s',
      env_ampli: 'the volume’s',
      suiveur: 'follows a track',
    },
    menu: ['Envelope', 'Filter envelope', 'Volume envelope', 'Follower'],
    autre: 'Envelope shown',
    /** Le réglage que la planche ne dessine pas : la courbe de la seule attaque. */
    courbeAttaque: 'Att.',
    maintien: 'Sustain',
  },
  batterie: 'A kit has no LFO or envelope: the follower and routes move it.',
  fils: {
    titre: 'Routes',
    combien: (n: number, sur: number) => `${n} of ${sur}`,
    lier: 'Link',
    colonnes: { qui: 'Source', quoi: 'Target', combien: 'Amount' },
    aucun: 'No routes',
    ligne: (qui: string, quoi: string) => `${qui} to ${quoi}`,
    quantite: (qui: string, quoi: string) => `${qui} to ${quoi}: amount`,
    reglages: (qui: string, quoi: string) => `Settings of route ${qui} to ${quoi}`,
    retirer: 'Remove route',
    fermer: 'Close',
    source: 'Source',
    cible: 'Target',
    toucher: 'A setting to touch…',
    deja: 'This route already exists',
    pleine: 'The routing table is full',
    /** Les noms courts des réglages les plus liés, à la façon de la planche. */
    cibles: {
      'osc1.fin': 'Pitch',
      'osc2.fin': 'Pitch 2',
      'osc3.fin': 'Pitch 3',
      'osc1.quantite': 'Osc 1 wave',
      'osc2.quantite': 'Osc 2 wave',
      'osc3.position': 'Osc 3 position',
      'melange.osc1': 'Osc 1 level',
      'melange.osc2': 'Osc 2 level',
      'melange.osc3': 'Osc 3 level',
    } as Readonly<Record<string, string>>,
    /** « Coupure 1 ». */
    deModule: (nom: string, numero: string) => `${nom} ${numero}`,
  },
} as const;

export const EFFETS_SCULPTER = {
  chaine: 'Effects chain',
  libre: 'Empty',
  parmi: (n: number) => `one effect out of ${n}`,
  emplacement: (n: number, nom: string) => `Slot ${n}: ${nom}`,
  melange: 'Mix',
  dose: (nom: string) => `${nom} mix`,
  allumer: (nom: string) => `${nom}: turn on or off`,
  menu: (nom: string) => `${nom}: menu`,
  actions: {
    couper: 'Turn off',
    allumer: 'Turn on',
    remplacer: 'Replace…',
    avant: 'Move one slot earlier',
    apres: 'Move one slot later',
    retirer: 'Remove',
  },
  choisir: (n: number) => `Choose the effect for slot ${n}`,
  vide: 'This slot is empty. Click its card to pick an effect.',
  ecran: (nom: string) => `${nom}: what it does to the sound`,
  rangees: {
    reglages: 'Settings',
    reste: 'The rest',
    dose: 'and its mix',
    suite: 'more',
    bandes12: 'Bands 1, 2',
    bandes34: 'Bands 3, 4',
  },
  egaliseur: {
    /** Les noms des types de bande, plus courts que ceux du registre : on voit à la courbe s'il est haut ou bas. */
    types: ['Shelf', 'Bell', 'Shelf', 'Low cut', 'High cut'],
    notes: ['low shelf', 'bell', 'high shelf', 'low cut', 'high cut'],
    bande: (n: number) => `Band ${n}`,
    coupeBas: 'Low cut',
    frequences: [
      [50, '50'],
      [100, '100'],
      [200, '200'],
      [500, '500'],
      [1000, '1k'],
      [2000, '2k'],
      [5000, '5k'],
      [10000, '10k'],
    ] as readonly (readonly [number, string])[],
    gains: [
      [12, '+12'],
      [6, '+6'],
      [0, '0 dB'],
      [-6, '−6'],
      [-12, '−12'],
    ] as readonly (readonly [number, string])[],
    ecran: 'The EQ: its curve and four bands, over the sound’s spectrum',
  },
} as const;
