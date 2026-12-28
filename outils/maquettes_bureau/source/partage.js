// Les morceaux, et où chacun en est sur les trois appareils. `la` : le même partout ; `neuf` : plus récent là-bas (il attend) ; `vieux` :
// l'appareil a une version d'avant ; null : il n'y est pas. Des morceaux inventés.
export const APPAREILS = ['DS', 'PHONE', 'MAC'];
export const CHANSONS = [
  { nom: 'OCTOPUS', bpm: 124, ton: 'F# MINOR', bras: 7, quand: 'NOW', ou: ['vieux', 'la', 'la'] },
  { nom: 'NIGHT BUS', bpm: 132, ton: 'A MINOR', bras: 5, quand: 'TODAY', ou: ['neuf', null, 'vieux'] },
  { nom: 'SODIUM LIGHT', bpm: 170, ton: 'E PHRYGIAN', bras: 8, quand: 'TODAY', ou: [null, 'neuf', 'vieux'] },
  { nom: 'LOW TIDE', bpm: 96, ton: 'D DORIAN', bras: 6, quand: 'YESTERDAY', ou: ['la', 'la', 'la'] },
  { nom: 'PAPER BOAT', bpm: 118, ton: 'C MINOR', bras: 4, quand: 'FRIDAY', ou: ['la', null, 'la'] },
  { nom: 'KELP', bpm: 140, ton: 'G MINOR', bras: 8, quand: 'FRIDAY', ou: [null, 'la', 'la'] },
  { nom: 'HARBOUR', bpm: 88, ton: 'B MINOR', bras: 5, quand: 'DEC 20', ou: ['la', null, null] },
  { nom: 'EIGHT ARMS', bpm: 174, ton: 'F MINOR', bras: 8, quand: 'DEC 18', ou: [null, null, 'la'] },
];
