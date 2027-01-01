// La feuille EXPORT sur le Mac (S623), en capitales. Les durées et les formats sont ceux de la feuille d'avant
// (exporter.ts).
export const EXPORT = {
  choix: { morceau: 'THE SONG', boucle: 'THE LOOP', pistes: 'EVERY TRACK APART' },
  scenes: (n: number, duree: string): string => `${n} ${n === 1 ? 'SCENE' : 'SCENES'}, ${duree}`,
  boucle: (mesures: number, duree: string): string => `WHAT PLAYS NOW, ${mesures} BARS, ${duree}`,
  fichiers: (n: number, duree: string): string =>
    n === 0 ? 'NOTHING PLAYS' : `${n} ${n === 1 ? 'FILE' : 'FILES'}, ${duree}${n === 1 ? '' : ' EACH'}`,
  qualite: 'QUALITY',
  bits: { 0: '24 BITS', 1: '32 BITS', 2: '16 BITS' } as Readonly<Record<number, string>>,
  cadence: 'RATE',
  dans: 'IN',
  changer: 'CHANGE',
  exporter: 'EXPORT AS WAV',
  part: (x: number): string => `${Math.round(100 * x)}%`,
  fermer: 'CLOSE',
  fait: 'DONE',
  /** Des bras qui jouent une machine, ou dont le son vient de l'entrée : le rendu ne les entend pas. */
  dehors: (n: number): string =>
    n === 1
      ? 'ONE TRACK PLAYS A MACHINE, IT WILL BE SILENT IN IT'
      : `${n} TRACKS PLAY A MACHINE, THEY WILL BE SILENT IN IT`,
  sans: (n: number): string =>
    n === 1 ? 'ONE PLUG-IN IS MISSING, IT WILL NOT BE IN IT' : `${n} PLUG-INS ARE MISSING, THEY WILL NOT BE IN IT`,
} as const;
