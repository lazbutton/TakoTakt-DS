// La batterie dans COMPO sur le Mac (S611), en capitales.
export const KIT = {
  energie: 'ENERGY',
  /** Au milieu de sa course : le kit joue ce qui est écrit. */
  ecrit: '0',
  tousLes: 'FILL EVERY',
  /** Dans l'ordre de « motif.relance ». */
  combien: ['OFF', '4 BARS', '8 BARS', '16 BARS'],
  /** De qui sont les réglages d'une rangée : de tous les fûts, ou d'un coup (« KICK 5 »). */
  toutLeKit: 'ALL DRUMS',
  unCoup: (fut: string, pas: number) => `${fut} ${pas}`,
  tenir: 'HOLD FOR A FILL',
  ecrire: 'WRITE IT DOWN',
} as const;
