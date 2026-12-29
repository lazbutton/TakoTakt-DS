// TakoTakt sur iPhone, debout : les mots de « MORE », le reste d'un bras (S540). En anglais ; les dessins les mettent en
// capitales.
export const PLUS = {
  /** Le mot qui l'ouvre, sous TYPE. */
  ouvrir: 'MORE',
  cases: { volume: 'Volume', pano: 'Pan', echo: 'Echo', reverbe: 'Reverb' },
  actes: {
    nommer: ['NAME', 'THIS TRACK'],
    varier: ['VARY', 'ANOTHER LIKE IT'],
    comparer: ['COMPARE', 'HOLD, AS IT WAS'],
    garder: ['KEEP', 'WITH YOUR SOUNDS'],
  },
  /** Un fût joue un fichier de son. */
  charger: 'LOAD',
  aucun: 'A SOUND FILE',
  enCours: 'READING IT',
  coupes: { debut: 'Start', fin: 'End', sens: 'Way', niveau: 'Level' },
  sens: ['FORWARD', 'BACK'],
} as const;
