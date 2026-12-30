// TakoTakt sur iPhone, debout (S501) : les mots du socle, tels qu'ils se dessinent (en capitales) et tels que les dit un
// lecteur d'écran.
export const BRAS = {
  dit: 'TakoTakt',
  bpm: (tempo: string): string => `${tempo} BPM`,
  rec: 'REC',
  modes: { compo: 'COMPO', live: 'LIVE' },
  onglets: {
    tracks: 'TRACKS',
    steps: 'STEPS',
    sound: 'SOUND',
    chords: 'CHORDS',
    scenes: 'SCENES',
    touch: 'TOUCH',
    mix: 'MIX',
    view: 'VIEW',
  },
  ajouter: 'ADD A TRACK',
  /** Le point de retour (S724) : le drapeau, puis ce que dit le bocal. */
  point: 'return point',
  pointPose: 'POINT SET',
  pointRendu: 'BACK',
  /** Ce qui est plein quand une copie pèserait trop. */
  morceau: 'SONG',
  actes: { type: 'TYPE', seule: 'SOLO', copier: 'COPY', oter: 'REMOVE', fini: 'DONE', fermer: 'CLOSE' },
  /** Ce qu'est un bras : son mot, et ce qu'il joue. */
  types: {
    accords: ['CHORDS', 'THE WHOLE CHORD'],
    basse: ['BASS', 'ITS LOWEST NOTE'],
    arpege: ['ARP', 'NOTE AFTER NOTE'],
    melodie: ['MELODY', 'YOUR OWN NOTES'],
    batterie: ['DRUMS', 'EIGHT PADS'],
    boucle: ['LOOP', 'WHAT JUST PLAYED'],
  },
  degres: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
  pasEncore: 'NOT YET',
} as const;
