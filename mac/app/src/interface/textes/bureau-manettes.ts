// TakoTakt Atelier : ce que la fenêtre du Mac dit des contrôleurs (S632). Jamais le nom d'une machine, ni celui de son port :
// un numéro, et une lueur quand on y touche.
export const MANETTES_DU_BUREAU = {
  annonces: {
    arrive: 'Controller plugged in',
    parti: 'Controller unplugged',
    programme: 'Controller: Shift and pad 3',
  },

  titre: 'MIDI',
  retour: 'BACK',
  entrees: 'INPUTS',
  comment: 'PLAY ONE, IT LIGHTS UP',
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

  horloge: 'CLOCK',
  interne: 'THIS MAC',
  externe: 'MIDI IN',
  recoit: { aucune: 'NOTHING COMING IN', recue: 'WAITING FOR START', suivie: 'FOLLOWING' },
  envoi: 'SEND IT TO',
  nulle: 'NOWHERE',
  debranchee: 'UNPLUGGED',

  molettes: 'KNOBS',
  apprendre: 'LEARN',
  tourne: 'TURN ONE',
  oublier: 'FORGET',
} as const;
