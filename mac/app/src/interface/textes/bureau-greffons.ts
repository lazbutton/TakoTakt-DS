// Les plugins de l'utilisateur dans SOUND (S622), en capitales. « Plug-in », jamais l'autre mot : c'est une marque.
const lourd = (o: number): string =>
  o < 1e6 ? `${Math.max(Math.round(o / 1e3), o > 0 ? 1 : 0)} KB` : `${(o / 1e6).toFixed(1)} MB`;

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
    sansMachine: 'NO MACHINE',
    plusSimple: 'SIMPLER',
    charge: 'LOADING',
    manque: 'NOT ON THIS MAC',
    arrete: 'TURNED OFF',
    pasEncore: 'NOT YET',
    imprime: 'PRINTED',
    change: 'CHANGED',
    ecoute: 'PLAYS THE PRINT',
  },
  /** Le morceau vient de prendre ce que l'app de l'iPhone ne sait pas encore lire. */
  pasSurIPhone: 'Not on iPhone yet',
  /** PRINT : le bras rendu en son, pour qui n'a pas ses plugins. */
  imprimer: {
    faire: 'PRINT FOR THE OTHERS',
    refaire: 'PRINT AGAIN',
    ecouter: 'HEAR IT',
    oter: 'UNDO PRINT',
    fait: 'PRINTED',
    arreter: 'STOP',
    part: (x: number): string => `PRINTING ${Math.round(x * 100)} %`,
    /** « poids » est prévu large. */
    poids: (poids: number, place: number): string => `UP TO ${lourd(poids)}, ${lourd(Math.max(place, 0))} LEFT`,
    pourquoi: {
      plugin: 'ITS PLUG-IN IS OFF',
      kit: 'NO PRINT FOR A KIT',
      ds: 'NO PRINT ON THE DS SIDE',
      entree: 'NO PRINT OF THE INPUT',
      suite: 'SECTIONS HAVE OWN CHORDS',
      long: 'TOO LONG TO PRINT',
      lourd: 'NO ROOM LEFT',
      vide: 'NOTHING TO HEAR',
      autre: 'THE TRACK IS GONE',
      arret: 'STOPPED',
      moteur: 'NOT PRINTED',
    },
  },
} as const;
