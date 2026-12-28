// Des plugins inventés, rangés par ce qu'ils font : la maquette n'en charge aucun et le dépôt est public, aucun nom n'est celui d'un vrai
// (l'app lira la liste de la machine). À la place de chacun, un des vingt-cinq effets de la maquette sonne (`sonne`), mené par ses quatre
// premiers réglages.
const g = (sonne, noms, repos) => ({ sonne, noms, repos });
export const GENRES = {
  EQ: g('arbres', ['LOW', 'LOW MID', 'HIGH MID', 'HIGH', 'LOW CUT', 'HIGH CUT', 'WIDTH', 'OUTPUT'], [50, 50, 50, 50, 0, 100, 50, 50]),
  COMP: g('diable', ['THRESHOLD', 'RATIO', 'ATTACK', 'MAKE UP', 'RELEASE', 'KNEE', 'SIDE CUT', 'MIX'], [60, 30, 30, 20, 40, 50, 20, 100]),
  DIRT: g('ampoule', ['MODEL', 'DRIVE', 'BIAS', 'MIX', 'TONE', 'DYNAMICS', 'STEREO', 'OUTPUT'], [0, 40, 30, 60, 55, 40, 50, 50]),
  SPACE: g('cathedrale', ['MODE', 'SIZE', 'DECAY', 'MIX', 'PRE DELAY', 'DAMPING', 'MOTION', 'WIDTH'], [50, 60, 30, 35, 10, 40, 25, 80]),
  ECHO: g('ricochets', ['TIME', 'FEEDBACK', 'WOBBLE', 'MIX', 'LOW CUT', 'HIGH CUT', 'DIRT', 'WIDTH'], [45, 40, 15, 35, 20, 70, 25, 60]),
  MOVE: g('poissons', ['VOICES', 'RATE', 'DEPTH', 'MIX', 'SHAPE', 'SPREAD', 'TONE', 'OUTPUT'], [40, 20, 60, 50, 30, 70, 50, 50]),
};
export const EFFETS_VST = {
  EQ: ['TIDE CURVE', 'URCHIN SHELF', 'QUIET SHELL', 'BRIGHT SHELL', 'SALT SMOOTHER', 'REEF FILTER 2', 'REEF FILTER 1', 'KELP FILTER'],
  COMP: ['CLAM PRESS', 'CLAM PRESS FET', 'CLAM PRESS VCA', 'WHALE PUSH', 'CLAM BANDS', 'TIDE WALL', 'BARNACLE BUS', 'SHRIMP PUNCH'],
  DIRT: ['RUST CRAB', 'EEL FUZZ', 'CRAB TAPE', 'ANEMONE TAPE', 'DIVER GRIT', 'MUD SKIPPER', 'OYSTER PREAMP', 'DUSTY SQUID'],
  SPACE: ['ABYSS HALL', 'BIG TRENCH', 'TRENCH ROOM', 'PEARL PLATE', 'SWELL CHAMBER', 'GROTTO VERB', 'GLASS LAGOON', 'LAGOON 8'],
  ECHO: ['SONAR ECHO', 'PING TIDE', 'SEA TAPE DELAY', 'LONG WAKE', 'BUBBLE DELAY', 'DRIFT ECHO', 'SHIFT RIPPLE', 'CREW DELAY'],
  MOVE: ['SWAY CHORUS', 'EDDY PHASER', 'STINGRAY JET', 'CURRENT PHASE', 'SHOAL CHOIR', 'SWELL MOTION', 'RIPTIDE MOD', 'SEAHORSE SPIN'],
};
/** Ceux qui jouent des notes : à la place du synthé du bras. `ids` : ce que leurs huit réglages mènent, ici, dans le synthé de la maquette. */
export const INSTRUMENTS = ['INKWELL 2', 'PLANKTON', 'NARWHAL 8', 'TINY NAUTILUS', 'CORAL FIVE', 'BIG KRAKEN', 'MANTA 7', 'SEA SAMPLER', 'SQUID ACID', 'SHOAL LAB', 'TWIN FINS', 'ABYSSAL 6', 'DEEP MEDUSA', 'STAGE TURTLE', 'TIDE STRINGS', 'WALRUS 6'];
export const D_INSTRUMENT = { noms: ['CUTOFF', 'RESO', 'ATTACK', 'RELEASE', 'TIMBRE', 'DRIVE', 'DETUNE', 'MOVEMENT'], ids: [9, 10, 20, 23, 33, 14, 37, 27] };
export const genreDe = (nom) => Object.keys(EFFETS_VST).find((k) => EFFETS_VST[k].includes(nom));
