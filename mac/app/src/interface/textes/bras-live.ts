// LIVE debout (S531) : les gestes tenus et le doigt sur le son.
export const LIVE = {
  /** Sous toutes les pages : le mot, et ce qu'il fait. */
  tenus: {
    break: ['BREAK', 'NO LOW END'],
    roll: ['ROLL', 'SNARE 1/16'],
    stutter: ['STUTTER', 'LAST 1/16'],
    wash: ['WASH', 'BIG ECHO'],
  },
  /** TOUCH : le mot, ce qu'il y a à gauche, à droite, en haut. */
  doigt: {
    filter: ['FILTER', 'DARK', 'BRIGHT', 'RESO'],
    echo: ['ECHO', 'SHORT', 'LONG', 'REPEATS'],
    crush: ['CRUSH', 'CLEAN', 'DIRTY', 'BITS'],
    space: ['SPACE', 'ROOM', 'ENDLESS', 'AMOUNT'],
  },
  /** Le cinquième mot de TOUCH : les huit molettes de tous les bras ; et ce qui leur rend ce qu'ils avaient. */
  knobs: 'KNOBS',
  rendre: 'BACK',
  /** Le temps de l'écho, d'après ce qu'il compte de doubles croches. */
  temps: { 1: '1/16', 2: '1/8', 3: '3/16', 4: '1/4', 6: '3/8', 8: '1/2' },
} as const;
/** MIX (S532). */
export const MIX = { couper: 'M', seule: 'S', rien: 'OFF' } as const;
