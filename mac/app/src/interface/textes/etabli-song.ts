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
    partagePerdu: (nom: string): string => `Shared folder ${nom} is gone`,
    partageAutre: 'Choose another folder',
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
  /** Le dossier que voit aussi le Mac (S651) : à choisir ; puis choisi, le toucher propose d'en changer ou d'y renoncer. */
  partager: 'Shared folder',
  laisser: (nom: string): string => `Shared: ${nom}`,
  laisserAutre: 'Change',
  laisserOui: 'Stop',
  /** Il n'est plus là : déplacé, effacé, l'app réinstallée. */
  perdu: (nom: string): string => `${nom} is gone`,
  /** Deux morceaux du même nom, un de chaque côté : où est celui-ci. */
  ici: 'HERE/',
  partout: 'SHARED/',
  dansICloud: 'ICLOUD',
  doubler: 'Duplicate',
  envoyer: 'Share',
  retirer: 'Remove',
  question: (nom: string): string => `Remove ${nom}?`,
  /** Celui du dossier partagé : le Mac le perd aussi. */
  questionPartout: (nom: string): string => `Remove ${nom} from your Mac too?`,
  oui: 'Remove',
  non: 'Keep',

  /** Ce qu'elle annonce : ce qui se tait pendant un export, ce qui est fini, ce qui n'a pas marché. */
  musique: 'Music',
  export: 'Export',
  rate: {
    ouvrir: 'Cannot open',
    exporter: 'No export',
    ecrire: 'Not saved',
    dossier: 'No folder',
    perdu: 'Folder is gone',
  },
  /** Les modes, en trois lettres, sur une pochette. */
  modes: ['MAJ', 'MIN', 'DOR', 'PHR', 'LYD', 'MIX', 'HAR', 'DOM'],
} as const;
