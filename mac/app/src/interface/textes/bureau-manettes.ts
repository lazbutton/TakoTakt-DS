// TakoTakt Atelier : ce que la fenêtre du Mac dit des contrôleurs (S632). Jamais le nom d'une machine, ni celui de son port :
// un numéro, et une lueur quand on y touche.
export const MANETTES_DU_BUREAU = {
  annonces: {
    arrive: 'Controller plugged in',
    parti: 'Controller unplugged',
    programme: 'Controller: Shift and pad 3',
  },

  comment: 'PLAY ONE TO SEE IT LIGHT UP',
  aucune: 'NOTHING PLUGGED IN',
  aucuneAide: 'THE KEYS OF THIS MAC ALWAYS PLAY',
  sansMoteur: 'THE ENGINE IS NOT HERE YET',
  entree: (n: number): string => `INPUT ${n}`,
  sortie: (n: number): string => `OUTPUT ${n}`,
  reseau: 'NETWORK',
  /** Ce qu'elle est. */
  controleur: 'CONTROLLER',
  clavier: 'KEYS',
  oui: 'ON',
  non: 'OFF',
  /** Ce que jouent ses touches. */
  choisie: 'CHOSEN TRACK',
  canal: 'BY CHANNEL',
  autre: 'ONE TRACK',
  /** Son horloge peut mener. */
  mene: 'CLOCK',

  horloge: 'CLOCK',
  interne: 'THIS MAC',
  externe: 'MIDI IN',
  recoit: {
    aucune: 'NOTHING COMING IN',
    recue: (bpm: number): string => `${bpm.toFixed(1)} BPM · WAITING`,
    suivie: (bpm: number): string => `FOLLOWING ${bpm.toFixed(1)} BPM`,
  },
  envoi: 'SEND IT TO',
  nulle: 'NOWHERE',
  debranchee: 'UNPLUGGED',

  molettes: 'KNOBS',
  /** Le métronome, la mesure comptée avant de partir, et REC « au pas » ou libre. */
  clic: 'CLICK',
  decompte: 'COUNT IN',
  rec: 'REC',
  ouiNon: ['ON', 'OFF'],
  facons: ['AT STEP', 'FREE'],
  apprendre: 'LEARN',
  tourne: 'TURN ONE',
  oublier: 'FORGET',
} as const;
