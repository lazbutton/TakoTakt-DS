// REC SAMPLE sur l'iPhone : les mots du Mac (prise.ts), et ceux qu'un petit écran dit autrement.
import { cretes } from '../ecrans/prise/loi';
import type { Faite } from '../ecrans/prise/prise.svelte';
import { PRISE } from './prise';

export const BRAS_PRISE = {
  ...PRISE,
  micro: 'MIC',
  bras: (place: number): string => `TRACK ${place}`,
  departs: { now: 'NOW', sound: 'AT A SOUND', bar: 'ON THE BAR' },
  attraper: 'CATCH',
  derniere: (n: number): string => (n === 1 ? 'THE LAST BAR' : `THE LAST ${n} BARS`),
  ecrit: 'RECORDING',
  attend: { now: 'STARTING', sound: 'WAITING FOR A SOUND', bar: 'WAITING FOR THE BAR' },
  sansMesure: 'PRESS PLAY, OR STOP',
  pourquoi: {
    permission: 'ALLOW THE MIC IN SETTINGS',
    absente: 'NO MIC HERE',
    partie: 'UNPLUGGED',
    materiel: 'THE MIC WILL NOT OPEN',
    moteur: 'NOT READY YET',
  },
  /** Ce que le bras en ferait. */
  dits: {
    son: 'PLAY IT WITH NOTES',
    fut: 'ON THE DRUM YOU PICKED',
    boucle: 'IN TIME WITH THE SONG',
    decoupe: 'CUT AT ITS HITS',
  },
  liste: 'FILES',
  fini: 'DONE',
  /** Sa crête, sous le ruban. */
  crete: (f: Faite): string => PRISE.crete(Math.max(...cretes(f.sons, 1))),
} as const;
