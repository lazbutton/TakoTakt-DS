// SOUND dans la fenêtre du Mac (S620, S621), en capitales : la chaîne d'un bras, ses pages, le choix d'un effet.
export const SOUND = {
  etapes: {
    synthe: 'SYNTH',
    osc: 'OSC',
    filtre: 'FILTER',
    env: 'ENV',
    lfo: 'LFO',
    kit: 'KIT',
    fut: 'HIT',
    boucle: 'LOOP',
  },
  pages: {
    osc: ['OSC 1', 'OSC 2', 'OSC 3', 'BODY'],
    filtre: ['FILTER 1', 'FILTER 2'],
    env: ['VOLUME', 'FILTER', 'MOD'],
    lfo: ['LFO 1', 'LFO 2', 'LFO 3', 'LFO 4'],
    egaliseur: ['BANDS 1 AND 2', 'BANDS 3 AND 4', 'OUT'],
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
  pano: 'Pan',
  tout: 'ALL SETTINGS',
  ajouter: 'ADD AN EFFECT',
} as const;
