// TakoTakt Atelier : les réglages de l'app, dans la fenêtre du Mac (S660). L'onglet des claviers a ses mots à lui
// (bureau-manettes.ts) ; ce qu'on lit à voix haute de la DS est dans bureau-ds.ts et bureau-import.ts.
const s = (n: number): string => (n === 1 ? '' : 'S');

export const REGLAGES_DU_BUREAU = {
  onglets: {
    son: 'SOUND',
    horloge: 'CLOCK AND KEYS',
    greffons: 'PLUG-INS',
    ecrans: 'SCREENS',
    raccourcis: 'SHORTCUTS',
    apropos: 'ABOUT',
  },
  fini: 'DONE',
  sansMoteur: 'THE ENGINE IS NOT HERE YET',
  oui: 'ON',
  non: 'OFF',

  son: {
    sortie: 'OUTPUT',
    entree: 'INPUT',
    duMac: 'SAME AS THE MAC',
    debranchee: (nom: string): string => `${nom} UNPLUGGED`,
    /** L'entrée choisie n'est plus branchée. */
    partie: 'UNPLUGGED',
    frequence: 'RATE',
    bloc: 'BUFFER',
    /** Au choix de la carte. */
    auto: 'AUTO',
    khz: (hz: number): string => `${Math.round(hz / 100) / 10} KHZ`,
    maintenant: 'NOW',
    echantillons: (n: number): string => `${n} SAMPLES`,
    latence: 'LATENCY',
    ms: (bloc: number, frequence: number): string => `${((bloc / frequence) * 1000).toFixed(1)} MS`,
    charge: 'LOAD',
    calcul: (pour100: number, voix: number): string => `${pour100}% · ${voix} VOICE${s(voix)}`,
    coupures: (n: number): string => `${n} DROPOUT${s(n)}`,
    refusee: 'THIS OUTPUT WILL NOT OPEN · THE ONE BEFORE STAYS',
    fils: (hors: number, fils: number): string => `${hors} OF ${fils} AUDIO THREADS ARE LATE`,
    filsAide: 'A BIGGER BUFFER OFTEN HELPS',
  },

  greffons: {
    trouves: (n: number): string => `${n} FOUND`,
    cherche: (faits: number, total: number): string => `LOOKING ${faits} OF ${total}`,
    demande: 'LOOKING',
    encore: 'LOOK AGAIN',
    encoreAide: 'GIVES THE ONES LEFT OUT ANOTHER TRY',
    autres: 'OTHER',
    dossiers: 'FOLDERS',
    aucunDossier: 'NONE',
    ecartes: 'LEFT OUT',
  },

  ecrans: {
    mini: 'MINI SCREEN',
    miniAide: ['A SMALL WINDOW THAT STAYS IN FRONT', 'CLICK IT FOR THE NEXT VIEW · TWICE TO MAKE IT BIG'],
    ipad: 'IPAD SCREEN',
    ipadAide: 'TAP IT FOR THE NEXT VIEW · YOUR SONG NEVER CHANGES',
    etat: {
      non: 'NOTHING LEAVES THIS MAC',
      attend: 'WAITING FOR AN IPAD',
      regarde: (n: number): string => (n === 1 ? 'ONE SCREEN IS WATCHING' : `${n} SCREENS ARE WATCHING`),
      sansReseau: 'THIS MAC IS NOT ON A NETWORK',
      pris: 'ANOTHER APP TAKES ITS PLACE',
      refuse: 'MACOS KEEPS IT CLOSED',
    },
    etapes: [
      'SAME WI-FI AS THIS MAC',
      'OPEN AQUARIUM ON THE IPAD',
      'NO APP? POINT ITS CAMERA HERE',
      'THEN SHARE · ADD TO HOME SCREEN',
    ],
    autoriser: 'CLICK ALLOW IF MACOS ASKS',
    adresse: (a: string): string => `HTTP://${a}`,
  },

  raccourcis: {
    menu: 'WITH CMD',
    fenetre: 'ON THE KEYBOARD',
    touches: { CmdOrCtrl: 'CMD', Shift: 'SHIFT', Alt: 'ALT', Ctrl: 'CTRL', Plus: 'PLUS', '-': 'MINUS', ',': 'COMMA' },
    liste: [
      ['SPACE', 'PLAY OR STOP'],
      ['TAB', 'NEXT PLACE'],
      ['1 TO 8', 'A TRACK · A SCENE IN LIVE'],
      ['ESC', 'CLOSE OR GO BACK'],
      ['LETTERS', 'PLAY WHAT IS AT THE BOTTOM'],
      ['Z X', 'ONE OCTAVE DOWN OR UP'],
      ['ARROWS', 'PUSH THE NOTES TAKEN'],
      ['BACKSPACE', 'TAKE THEM OUT'],
      ['CMD A C X V D', 'ALL · COPY · CUT · PASTE · DOUBLE'],
      ['SHIFT', 'TEN TIMES FINER'],
      ['TWO CLICKS', 'A SETTING GOES BACK TO REST'],
    ],
  },

  apropos: {
    app: 'TAKOTAKT ATELIER',
    version: (v: string): string => `VERSION ${v}`,
    travail: 'WORKING COPY',
    moteur: (v: string): string => `ENGINE ${v}`,
    dedans: 'WHAT IS INSIDE',
  },
} as const;
