// Les plugins de l'utilisateur dans SOUND (S622), en capitales. « Plug-in », jamais l'autre mot : c'est une marque.
export const GREFFONS = {
  cherche: (faits: number, total: number): string => (total === 0 ? 'LOOKING' : `LOOKING, ${faits} OF ${total}`),
  combien: (n: number, quoi: 'effet' | 'synthe'): string =>
    n === 0
      ? 'NONE ON THIS MAC'
      : `${n} ${quoi === 'synthe' ? (n === 1 ? 'SYNTH' : 'SYNTHS') : n === 1 ? 'EFFECT' : 'EFFECTS'}`,
  rien: 'NOTHING BY THAT NAME',
  encore: 'SCAN AGAIN',
  sansEditeur: 'OTHER',
  sansNom: 'PLUG-IN',
  fenetre: 'OPEN WINDOW',
  /** Une place que rien ne tient encore : tourner un bouton dans sa fenêtre l'y met. */
  place: (n: number): string => `KNOB ${n}`,
  libre: '-',
  /** Pendant REC, un neuvième bouton que rien ne laisse entrer. Un dessin l'écrit : les capitales viennent de lui. */
  pleines: 'Eight knobs at most',
  oui: 'ON',
  non: 'OFF',
  appareils: { mac: 'MAC', telephone: 'PHONE', ds: 'DS' },
  ailleurs: {
    telQuel: 'AS IT IS',
    sansLui: 'NO PLUG-IN',
    dehors: 'LEFT OUT',
    sansEffets: 'NO EFFECTS',
    plusSimple: 'SIMPLER',
    charge: 'LOADING',
    manque: 'NOT ON THIS MAC',
    arrete: 'TURNED OFF',
  },
} as const;
