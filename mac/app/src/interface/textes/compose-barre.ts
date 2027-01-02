// La barre du haut (S806) : ses mots, tels qu'ils se dessinent, en capitales. Les lieux, REC et le tempo restent dans
// bureau-socle.ts.
export const BARRE_T = {
  boucle: 'LOOP',
  morceau: 'SONG',
  clic: 'CLICK',
  /** La section qui joue, et où elle en est. */
  section: (nom: string, mesure: number, mesures: number): string => `${nom} · ${mesure}/${mesures}`,
  /** Celle qui attend la mesure : « DROP IN 2 » ; « DROP NEXT » quand on ne sait pas dans combien. */
  attend: (nom: string, mesures: number | null): string => (mesures === null ? `${nom} NEXT` : `${nom} IN ${mesures}`),
  temps: (ecoule: string, duree: string): string => `${ecoule} / ${duree}`,
  charge: (pour: number): string => `CPU ${pour}`,
  /** Les trous dans le son depuis que le moteur tourne. */
  decrochages: (n: number): string => (n === 1 ? '1 DROP' : `${n} DROPS`),
  /** Rien ne sort. */
  silence: '-',
} as const;
