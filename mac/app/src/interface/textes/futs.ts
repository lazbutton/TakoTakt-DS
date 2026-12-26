// TakoTakt Atelier, la batterie (mac/PLAN-BATTERIE.md) : les textes que plusieurs fiches partagent (S300). En anglais,
// d'après le glossaire de mac/PLAN-SIMPLE.md et « Les noms convenus » du plan. Chaque fiche a le sien :
// textes/futs-<fiche>.ts, avec ses lignes d'aide sous l'export AIDE (des clés « futs-… »).

export const FUTS = {
  /** Les huit fûts, dans l'ordre des lignes. */
  noms: ['Kick', 'Snare', 'Hat', 'Open', 'Clap', 'Tom', 'Perc', 'Ride'],
  nom: (fut: number): string => FUTS.noms[fut] ?? '',
  /** Les cinq voies de la loupe, dans l'ordre de VOIES_DES_FUTS. */
  voies: { force: 'Velocity', coups: 'Rolls', chance: 'Chance', avance: 'Timing', note: 'Tune' },
} as const;
