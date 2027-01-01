// REC SAMPLE, enregistrer un sample : les mots, en anglais, tels qu'ils se dessinent.
export const PRISE = {
  ouvrir: 'REC SAMPLE',
  deQuoi: 'FROM',
  entree: 'INPUT',
  tout: 'ALL',
  mesures: 'BARS',
  libre: 'FREE',
  depart: 'START',
  departs: { now: 'NOW', sound: 'AT A SOUND', bar: 'ON THE BAR' },
  /** Ce que fait le rond, et ce qui se passe. */
  enregistrer: 'RECORD',
  attraper: (n: number): string => (n === 1 ? 'CATCH THE LAST BAR' : `CATCH THE LAST ${n} BARS`),
  arreter: 'STOP',
  attend: { now: 'STARTING', sound: 'WAITING FOR A SOUND', bar: 'WAITING FOR THE BAR' },
  /** Le morceau est à l'arrêt : il n'y a pas de mesure à attendre. */
  sansMesure: 'PRESS PLAY, OR STOP',
  /** L'entrée n'écoute pas. */
  pourquoi: {
    permission: 'MACOS KEEPS THE MICROPHONE CLOSED · SYSTEM SETTINGS, PRIVACY',
    absente: 'THIS INPUT IS NOT HERE · PICK ANOTHER IN SETTINGS',
    partie: 'UNPLUGGED',
    materiel: 'THIS INPUT WILL NOT OPEN',
    moteur: 'THE ENGINE IS NOT HERE YET',
  },
  secondes: (s: number): string => `${s.toFixed(1)} S`,
  combien: (n: number): string => (n === 1 ? '1 BAR' : `${n} BARS`),
  /** La force du plus fort, de 0 à 1. */
  crete: (x: number): string =>
    x >= 0.999 ? 'TOO LOUD' : x < 0.0003 ? 'SILENT' : `PEAK ${(20 * Math.log10(x)).toFixed(0)} DB`,
  /** Ce que le bras en fait. */
  faire: { son: 'SAMPLE', fut: 'DRUM', boucle: 'LOOP', decoupe: 'CHOP' },
  encore: 'AGAIN',
  garder: 'KEEP',
  /** Le nom d'une prise ; d'un bras, le sien. */
  nom: 'Take',
  souci: {
    arret: 'PRESS PLAY FIRST',
    tot: 'LISTENING',
    lent: 'TOO SLOW',
    rate: 'TRY AGAIN',
    vide: 'SILENT',
    trop_gros: 'TOO BIG',
    fichier: 'CANNOT WRITE IT',
  },
} as const;
