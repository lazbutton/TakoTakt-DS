// SOUND dans la fenêtre du Mac (S620, S621), en capitales : la chaîne d'un bras, ses pages, le choix d'un effet.
import { ENTREE } from './bras-entree';

export const SOUND = {
  etapes: {
    synthe: 'SYNTH',
    machine: 'MACHINE',
    entree: ENTREE.etape,
    osc: 'OSC',
    filtre: 'FILTER',
    env: 'ENV',
    lfo: 'LFO',
    kit: 'KIT',
    fut: 'HIT',
    boucle: 'LOOP',
  },
  pages: {
    machine: ['KNOBS', 'CC THEY SEND'],
    osc: ['OSC 1', 'OSC 2', 'OSC 3', 'BODY'],
    filtre: ['FILTER 1', 'FILTER 2'],
    env: ['VOLUME', 'FILTER', 'MOD'],
    lfo: ['LFO 1', 'LFO 2', 'LFO 3', 'LFO 4'],
    fut: ['MAIN', 'BODY', 'SNAP', 'NOISE', 'COLOR'],
    egaliseur: ['BANDS 1 AND 2', 'BANDS 3 AND 4', 'OUT'],
  },
  /** La page de plus d'un bras qui joue un fichier. */
  grains: 'GRAINS',
  /** Celle d'un fût qui en joue un : ses coupes. */
  fichier: 'FILE',
  /** Le corps du fût va à la tonique du morceau. */
  accorder: 'TUNE TO KEY',
  /** Ce que TakoTakt Lab tire de ce fichier : une corde, une voix, une nappe, une bande. */
  faire: {
    mot: 'MAKE',
    types: { pluck: 'PLUCK', talk: 'TALK', pad: 'PAD', tape: 'TAPE' },
    enRoute: 'MAKING',
    court: 'TOO SHORT',
    rate: 'COULD NOT MAKE IT',
  },
  /** Les effets, par famille. */
  familles: { eq: 'EQ', comp: 'COMP', dirt: 'DIRT', space: 'SPACE', echo: 'ECHO', move: 'MOVE' },
  effets: 'EFFECTS',
  plugins: 'PLUG-INS',
  synthes: 'YOUR PLUG-IN SYNTHS',
  unSynthe: 'USE A PLUG-IN SYNTH',
  chercher: 'TYPE A NAME',
  annuler: 'CANCEL',
  rien: 'NOTHING BY THAT NAME',
  allumer: 'TURN ON',
  eteindre: 'TURN OFF',
  changer: 'SWAP',
  oter: 'REMOVE',
  /** Le niveau et la place d'un fût dans son kit. */
  niveau: 'Level',
  /** Le niveau du fichier qu'un fût joue : « Level » est celui du fût. */
  gain: 'Gain',
  pano: 'Pan',
  /** Ce qu'une page a de plus que celle de l'iPhone. */
  largeur: 'Width',
  sub: { onde: 'Sub wave', octave: 'Sub oct' },
  bruit: { sorte: 'Noise type', bande: 'Noise band' },
  /** Ce qui fait bouger un réglage : son mot sur la ligne, son nom entier. */
  sources: {
    lfo1: ['1', 'LFO 1'],
    lfo2: ['2', 'LFO 2'],
    lfo3: ['3', 'LFO 3'],
    lfo4: ['4', 'LFO 4'],
    env_mod: ['ENV', 'ENV'],
    suiveur: ['KICK', 'THE KICK'],
    velocite: ['VEL', 'VELOCITY'],
  },
  lfo: 'LFO',
  mene: (nom: string): string => `${nom} MOVED BY`,
  cliquer: (source: string): string => `CLICK WHAT ${source} MOVES`,
  menerUnReglage: 'MOVE A SETTING',
  deplus: (n: number): string => `${n} MORE`,
  pasAPas: 'STEP BY STEP',
  force: 'VELOCITY',
  effacer: 'CLEAR',
  comparer: 'HOLD TO COMPARE',
  accepter: 'ACCEPT',
  avant: 'BEFORE',
  apres: 'AFTER',
  lire: 'PRESS PLAY TO SEE IT',
  tout: 'ALL SETTINGS',
  ajouter: 'ADD AN EFFECT',
  /** Depuis l'écho, la réverbe ou ALL. */
  retourAMix: 'BACK TO MIX',
} as const;
