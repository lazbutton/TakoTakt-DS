// SONG, sur l'établi (S442) : les morceaux du dossier, le temps, le nom, l'horloge, la lumière. En anglais.
export const ETABLI_SONG = {
  morceaux: 'Songs',
  temps: 'Time',
  nom: 'Name',
  horloge: 'Clock',
  ecran: 'Screen',

  // SONGS.
  neuf: 'New',
  ouvrir: 'Open',
  exporter: 'Export',
  dire: {
    neuf: 'New song',
    ouvrir: 'Open this song',
    exporter: 'Export this song',
    taper: 'Tap the tempo',
    departs: 'Starting points',
    depart: (nom: string, tempo: number): string => `${nom}, ${tempo}`,
    fichier: 'Open a song from Files',
    partager: 'Choose the folder to share with your Mac',
    partage: (nom: string): string => `Shared folder: ${nom}`,
    partageNon: (nom: string): string => `Yes, stop using ${nom}`,
    partageOui: 'Keep sharing',
    doubler: (nom: string): string => `Duplicate ${nom}`,
    envoyer: (nom: string): string => `Share ${nom}`,
    retirer: (nom: string): string => `Remove ${nom}`,
    retirerOui: (nom: string): string => `Yes, remove ${nom}`,
    retirerNon: 'Keep it',
  },
  taper: 'Tap',

  // La feuille de NEW : les cinq départs, puis ce qu'on fait du disque qu'on a devant soi.
  feuille: 'New song',
  vide: 'Empty',
  fichier: 'From Files',
  /** Le dossier que voit aussi le Mac (S651) : à choisir ; puis choisi, le toucher demande s'il faut le laisser. */
  partager: 'Shared folder',
  laisser: (nom: string): string => `Stop sharing ${nom}?`,
  laisserOui: 'Stop',
  dansICloud: 'ICLOUD',
  doubler: 'Duplicate',
  envoyer: 'Share',
  retirer: 'Remove',
  question: (nom: string): string => `Remove ${nom}?`,
  oui: 'Remove',
  non: 'Keep',

  /** Ce qu'elle annonce : ce qui se tait pendant un export, ce qui est fini, ce qui n'a pas marché. */
  musique: 'Music',
  export: 'Export',
  rate: { ouvrir: 'Cannot open', exporter: 'No export', ecrire: 'Not saved', dossier: 'No folder' },
  /** Les modes, en trois lettres, sur une pochette. */
  modes: ['MAJ', 'MIN', 'DOR', 'PHR', 'LYD', 'MIX', 'HAR'],
} as const;
