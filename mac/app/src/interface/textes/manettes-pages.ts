// TakoTakt Atelier : les mots des pages Contrôleurs (feuilles/manettes/, grille/Duo, Apc, Minilab, Bcr, Manettes).
// Ce que l'app dit des contrôleurs hors de ces pages est dans manettes.ts.
import { nomDeNote } from '../composants/touches';

export const MANETTES_PAGES = {
  titre: 'Controllers',
  terminer: 'Done',
  onglets: ['The duo', 'APC mini', 'MiniLab 3', 'BCR32', 'Settings'] as const,
  ongletsDit: 'Controller pages',

  /** Les noms imprimés sur les appareils. */
  appareils: { apc: 'APC mini', minilab: 'MiniLab 3' },
  dessins: {
    apc: 'Drawing of the APC mini',
    minilab: 'Drawing of the MiniLab 3',
    bcr: 'Drawing of the BCR32',
    boutons: ['Shift', 'Hold', 'Oct −', 'Oct +'],
    sousLesPads: ['Arp', 'Pad', 'Prog', 'Loop', 'Stop', 'Play', 'Rec', 'Tap'],
    banque: 'PADS A',
  },

  duo: {
    titre: 'The APC writes. The MiniLab plays.',
    sous: 'One track is selected, the same everywhere: on screen, on the pads, under your fingers.',
    choisie: 'Selected track',
    apc: [
      ['The pads: the grid', 'In Compo, the selected track’s steps. In Live, the scenes.'],
      ['Right side', 'The page of eight steps. In Live: launch the scene.'],
      ['Bottom', 'Choose one of the eight columns.'],
      ['Shift', 'Held: what is printed on the buttons, and the screen reminds you.'],
      ['The nine faders', 'The volumes of the eight columns, then the master.'],
    ],
    minilab: [
      ['The keyboard', 'Plays the selected track.'],
      ['The eight pads', 'A: eight effects to hold. B: the scenes.'],
      ['The eight knobs', 'The eight macros of the sound.'],
      ['The four faders', 'Filter, echo, reverb, distortion.'],
      ['Main knob and screen', 'Turn: another sound.'],
      ['Shift + a pad', 'Stop, play, ●, tap.'],
    ],
    ensemble: 'Together',
    gestes: [
      ['Hold a step, play a note', 'The step takes the note and its velocity.'],
      ['Hold a step, turn a knob', 'The setting applies to this step only.'],
      ['Pick a track on one', 'The other follows. Unlinked, the keyboard keeps its own.'],
    ],
  },

  apc: {
    titre: 'APC mini: the grid',
    sous: 'Without Shift, you choose, write, launch. With Shift, you do what is printed on the button.',
    shift: 'Shift held',
    shiftDit: 'what each button becomes, under its printed name',
    droite: ['Scenes', 'Solo', 'Mute', 'Capture ●', 'free', 'Steps', 'Notes', 'Play, stop'],
    bas: ['Volumes', 'Pans', 'Sends', 'Macros', 'Oct. +', 'Oct. −', 'Page −', 'Page +'],
    vuesTitre: 'Three views for the pads',
    vuesDit: 'the first two follow the screen',
    vues: [
      ['Scenes', 'One row per scene, one column per track. A pad: the track plays there, or not.'],
      ['Steps', 'Eight steps of the selected track. A pad: add or remove the note.'],
      ['Notes', 'Without a keyboard: the scale on the pads, one octave per row.'],
    ],
    seule: 'Alone, without the MiniLab',
    astuces: [
      ['Play notes', 'Shift + NOTE: the pads become a keyboard, in the song’s scale.'],
      [
        'Adjust the sound',
        'Shift + DEVICE: the eight faders become the eight macros. Shift + VOLUME: they are volumes again.',
      ],
      ['Play, capture', 'Shift + STOP ALL plays and stops. Shift + REC ARM captures into the steps what is played.'],
    ],
  },

  minilab: {
    titre: 'MiniLab 3: the instrument',
    sous: 'It plays the selected track, adjusts its sound, and holds the live: effects, scenes.',
    points: {
      clavier: [
        'The keyboard plays the selected track',
        'With ●, what you play is written into the steps. Drums selected: eight white keys, eight drums.',
      ],
      pads: [
        'The eight pads: the live',
        'Bank A: eight effects, while held; the harder you press, the stronger. Bank B: the eight scenes.',
      ],
      molettes: (noms: readonly string[]) =>
        [
          'The eight knobs: the macros',
          `${noms.join(', ')}… They turn endlessly: no value jumps when you change track.`,
        ] as const,
      faders: [
        'The four faders: the live too',
        'Filter, Echo, Reverb, Distortion, on the whole song. At the bottom, they do nothing.',
      ],
      molette: [
        'The main knob and its screen',
        'Turn: hear the next sound in the loop. Press: keep it. With Shift: change track.',
      ],
      shift: ['Shift + a pad', 'What is written below. The “loop” pad switches between Compo and Live.'],
    },
    rangees: {
      a: 'Pads A: eight effects to hold',
      b: 'Pads B: the scenes',
      shift: 'Shift + a pad',
    },
    effets: ['Break', 'Roll', 'Freeze', 'Chop', 'Bits', 'Flanger', 'Grains', 'Infinite'],
    avecShift: ['Arp', 'Pads A, B', 'Program', 'Loop', 'Stop', 'Play', 'Capture ●', 'Tap'],
    pasDeScene: '—',
    /** Le programme Arturia : ni la molette centrale ni Shift ne disent rien à l'app. */
    programme: 'MiniLab in Arturia program: Shift and pad 3, until the DAW program.',
    apprendre: 'Its knobs drive the macros: “Learn” does not see them.',
  },

  bcr: {
    titre: 'BCR32: the whole sound',
    sous: 'Eight macros is the MiniLab. Thirty-two knobs is the whole sound, row by row.',
    prevu: 'What is planned',
    points: [
      ['Top: choose', 'The eight columns: five tracks, then Kick, Snare, Hat.'],
      ['Below: mute', 'The same column, muted or unmuted.'],
      ['T1 to T4: four pages', 'Essentials, source, filters and envelopes, motion.'],
      ['32 knobs: the whole sound', 'Four rows of eight, like on screen in Shape. The rings show the values.'],
      ['Inst, Mixer, Play', 'The sound, the mix (volume, pan, echo, reverb of the eight columns), playback.'],
    ],
    /** Elle n'a aucun profil : rien de tout cela ne marche encore. */
    pas: 'Not supported yet',
    pasDit: 'The app has no profile for the BCR32: plugged in, it is a MIDI device like any other.',
    rangees: ['Macros', 'Source', 'Filter', 'Envelope'],
    pages: ['T1', 'T2', 'T3', 'T4'],
    ecran: 'SND',
    boutons: ['Edit', 'Exit', 'Store', 'Learn', '◄', '►', 'Inst', 'Mixer', 'Reset', 'Play'],
    source: ['Wave 1', 'Wave 2', 'Semi', 'Detune', 'Mix', 'Sub', 'Noise', 'Glide'],
    filtre: ['Type', 'Cutoff', 'Reso', 'Env.', 'Key track', 'Drive', 'Filter 2', 'Mix 1-2'],
    enveloppe: ['Attack', 'Decay', 'Sustain', 'Release', 'Volume', 'Pan', 'Echo', 'Reverb'],
  },

  reglages: {
    titre: 'What is plugged in',
    sous: 'A controller always keeps the same role, alone or not. Plug, unplug: nothing moves.',
    cas: [
      ['No controller', 'Everything works with the mouse and the Mac keyboard. Nothing is missing.'],
      ['Just one', 'It keeps its role. The rest is done on screen.'],
      ['Both', 'Each keeps its role, and three gestures are added.'],
    ],
    autre: ['Another MIDI device', 'Learn a knob: Settings › Keyboards.'],
    branche: { apc: 'plugged in', minilab: 'plugged in', bcr: 'plugged in' },
    absent: { apc: 'not plugged in', minilab: 'not plugged in', bcr: 'not plugged in' },
    apc: { nom: 'APC mini mk2', role: 'The grid: steps, scenes, volumes.' },
    minilab: { nom: 'MiniLab 3', role: 'The instrument: keyboard, macros, and the live.' },
    bcr: {
      nom: 'BCR32',
      role: 'The whole sound: thirty-two knobs.',
      dit: 'No profile yet: nothing to set.',
    },
    utiliser: (nom: string) => `Use ${nom}`,
    padsSuivent: 'Pads follow the screen',
    ouiNon: ['On', 'Off'],
    lumiere: 'Pad brightness',
    clavier: 'The keyboard plays',
    claviers: ['the selected track', 'always Melody'],
    gamme: 'Out of scale',
    gammes: ['Free', 'Snapped'],
    ensemble: { nom: 'Together', dit: 'When several controllers are plugged in.' },
    liens: ['Linked', 'Independent'],
    liensDit:
      'Linked: one selected track for all. Independent: each keeps its own, the keyboard can play Bass while the APC writes Drums.',
    reperes: { nom: 'Markers', dit: 'Outline and name on screen what each controller holds.' },
  },

  /** Le dernier message d'un appareil, en clair. */
  dernier: {
    titre: 'Last message',
    aucun: 'No message received',
    enfonce: 'pressed',
    relache: 'released',
    valeur: (v: number) => `at ${v}`,
    pression: (v: number) => `pressure ${v}`,
    pads: (rangee: number, colonne: number) => `pad, row ${rangee}, column ${colonne}`,
    padMinilab: (banque: 'A' | 'B', n: number) => `pad ${banque}${n}`,
    bas: (n: number) => `bottom button ${n}`,
    droite: (n: number) => `right button ${n}`,
    shift: 'Shift',
    fader: (n: number) => `fader ${n}`,
    general: 'master fader',
    molette: (n: number) => `knob ${n}`,
    centrale: (shift: boolean) => (shift ? 'main knob (Shift)' : 'main knob'),
    bande: 'right strip',
    pousser: (shift: boolean) => (shift ? 'main knob pressed (Shift)' : 'main knob pressed'),
    shiftPad: (n: number) => `Shift + pad ${n}`,
    note: (n: number) => `note ${nomDeNote(n)}`,
    inconnu: 'button the app doesn’t know',
    systeme: 'device message',
  },
} as const;
