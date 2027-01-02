// Voir le son (S808) : les mots des cinq vues, en capitales.
export const VOIR = {
  onde: 'WAVE',
  /** L'étape après laquelle on regarde l'onde. */
  apres: (etape: string): string => `AFTER ${etape}`,
  filtre: 'FILTER',
  eteint: 'OFF',
  /** D'un kit, qui n'a pas de filtre à lui. */
  spectre: 'SPECTRUM',
  enveloppes: ['VOLUME ENVELOPE', 'FILTER ENVELOPE', 'MOD ENVELOPE'],
  boucle: 'LOOPS',
  temps: { delai: 'WAIT', attaque: 'ATTACK', palier: 'HOLD', declin: 'DECAY', maintien: 'SUSTAIN', relache: 'RELEASE' },
  lfo: 'LFO',
  /** Ce que mène un LFO sans fil. */
  rien: 'NOTHING',
  deplus: (n: number): string => `${n} MORE`,
  combien: (n: number): string => `${n} SETTINGS`,
  quiBouge: 'WHAT MOVES WHAT',
  rienNeBouge: 'NOTHING MOVES YET',
  /** D'où part ce qui bouge ; les autres gardent le nom du registre. */
  sources: {
    lfo1: 'LFO 1',
    lfo2: 'LFO 2',
    lfo3: 'LFO 3',
    lfo4: 'LFO 4',
    env_ampli: 'ENV 1',
    env_filtre: 'ENV 2',
    env_mod: 'ENV 3',
    velocite: 'VEL',
    suiveur: 'KICK',
    note: 'KEY',
  } as Readonly<Record<string, string>>,
  sortie: 'OUT',
  silence: '- DB',
} as const;
