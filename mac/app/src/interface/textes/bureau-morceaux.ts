// Les morceaux et leur dossier (S650) : la feuille de la nouvelle fenêtre du Mac, et ce qui s'annonce quand un morceau a
// changé sur un autre appareil.
export const BUREAU_MORCEAUX = {
  titre: 'SONGS',
  /** Où est le dossier. */
  ou: {
    icloud: 'ICLOUD DRIVE',
    documents: 'THIS MAC ONLY',
    sansICloud: 'ICLOUD DRIVE IS OFF',
    refuse: 'ICLOUD DRIVE IS CLOSED TO THIS APP',
    rien: 'NO FOLDER',
  },
  /** Un morceau qui vit ailleurs que dans le dossier. */
  dans: (dossier: string): string => `IN ${dossier.toUpperCase()}`,
  dansICloud: 'STILL IN ICLOUD',
  ligne: (tempo: number, ton: string): string => `${tempo} BPM, ${ton}`,
  illisible: 'DOES NOT OPEN',
  vide: 'NO SONG YET',
  pistes: (n: number): string => (n === 1 ? '1 TRACK' : `${n} TRACKS`),
  quand: { maintenant: 'NOW', aujourdhui: 'TODAY', hier: 'YESTERDAY' },
  jours: ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  mois: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  ouvrir: 'OPEN',
  /** « BACK TO TODAY, 14:02 » : la version d'avant. */
  revenir: (quand: string): string => `BACK TO ${quand}`,
  neuf: 'NEW',
  partirDe: 'START FROM',
  renommer: 'RENAME',
  copier: 'COPY',
  jeter: 'DELETE',
  jeterVraiment: 'MOVE TO TRASH',
  deLaDs: 'FROM THE DS',
  dUnFichier: 'FROM A FILE',
  exporter: 'EXPORT',
  reglages: 'SETTINGS',
  pasEcrit: 'NOT SAVED',
  annonces: {
    separe: (nom: string): string => `Changed on two devices, both kept. This one: ${nom}`,
    relu: (nom: string): string => `${nom} changed on another device`,
  },
} as const;
