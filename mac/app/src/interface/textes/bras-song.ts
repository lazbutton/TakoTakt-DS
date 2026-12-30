// TakoTakt sur iPhone, debout : les mots de la feuille du morceau (S540). En anglais ; ce sont les dessins qui les mettent
// en capitales.
export const SONG = {
  cases: { tempo: 'Tempo', swing: 'Swing' },
  /** Ce qu'on fait du morceau, et ce que cela fait. */
  actes: {
    taper: ['TAP', 'THE TEMPO'],
    nommer: ['NAME', 'THIS SONG'],
    neuf: ['NEW', 'FIVE STARTS'],
    ouvrir: ['OPEN', 'YOUR SONGS'],
    copier: ['COPY', 'ONE MORE LIKE IT'],
    oter: ['REMOVE', 'IT ASKS FIRST'],
    partager: ['SHARE', 'SONG, WAV, TRACKS'],
    reglages: ['SETTINGS', 'LIGHT, BUZZ, CLOCK, REC'],
  },
  fini: 'DONE',
  retour: 'BACK',

  bpm: (tempo: number): string => `${tempo} BPM`,
  minutes: (n: number): string => `${n} MIN`,

  /** OPEN : d'où vient un morceau qui n'est pas là. */
  fichiers: 'FROM FILES',
  ds: 'FROM THE DS',
  tris: ['RECENT', 'NAME', 'TEMPO'],
  /** Un seul morceau de la liste. */
  un: { ouvrir: 'OPEN', copier: 'COPY', partager: 'SHARE', oter: 'REMOVE' },
  question: 'REMOVE IT FOR GOOD ?',
  /** Celui du dossier partagé s'en va de tous les appareils. */
  questionPartout: 'IT LEAVES YOUR MAC TOO',
  oui: 'YES, REMOVE',
  non: 'KEEP IT',

  /** Le dossier que voit aussi le Mac (S651) : la ligne d'OPEN, puis sa vue. */
  dossier: {
    choisir: ['SHARED FOLDER', 'WITH YOUR MAC'],
    ouvrir: 'SHARED',
    gere: 'CHANGE OR STOP',
    perdu: (nom: string): string => `${nom} IS GONE`,
    rechoisir: 'CHOOSE IT AGAIN',
    dit: 'NEW SONGS GO THERE TOO',
    ditPerdu: 'YOUR OTHER SONGS ARE HERE',
    changer: ['CHANGE', 'ANOTHER FOLDER'],
    reprendre: ['CHOOSE', 'THE SAME OR ANOTHER'],
    laisser: ['STOP', 'ITS SONGS STAY IN IT'],
  },
  /** Dans la liste : il est au Mac aussi ; il descendra d'iCloud quand on l'ouvrira. */
  partage: 'SHARED',
  dansICloud: 'STILL IN ICLOUD',

  /** SHARE. */
  partages: {
    morceau: ['THE SONG', 'IT OPENS ON THE MAC'],
    wav: ['WAV', 'ALL ITS SCENES'],
    pistes: ['TRACKS', 'ONE WAV EACH'],
  },
  /** Où en est le rendu, en centièmes ; les lettres des dessins n'ont pas le signe. */
  enRoute: (part: number): string => `${part} OF 100`,

  /** SETTINGS. */
  lumiere: { clair: 'Bright', repos: 'Dim', veille: 'Sleep' },
  /** Au bout de combien de minutes sans la toucher. */
  apres: (minutes: number): string => `${minutes} MIN`,
  vibre: 'Buzz',
  /** Le métronome, la mesure comptée avant de partir, et REC « au pas » ou libre. */
  clic: 'Click',
  decompte: 'Count in',
  rec: 'Rec',
  facons: ['AT STEP', 'FREE'],
  oui_non: ['OFF', 'ON'],
  horloge: 'Clock',
  envoi: 'Send',

  /** Le clavier du téléphone. */
  noms: { morceau: 'Song name', scene: 'Scene name', piste: 'Track name' },
  garder: 'DONE',
  annuler: 'CANCEL',

  /** Ce que la pieuvre annonce. */
  rate: { ouvrir: 'CANNOT OPEN', exporter: 'NO EXPORT' },
  musique: 'MUSIC',
  export: 'EXPORT',
} as const;
