// TakoTakt Atelier : les textes du départ et de la reprise d'un morceau de la DS (S68). Ceux de l'ancien écran
// Importer restent les siens (importer.ts) : les planches en disent d'autres.
const s = (n: number): string => (n > 1 ? 's' : '');

export const DEPART = {
  etiquette: 'Start',
  titre: 'A song, right away.',
  sous: 'Chords, five tracks, scenes. Nothing else to learn.',
  nouveau: { titre: 'New song', quoi: 'empty, 120 BPM, the starter kit', touche: '⌘N' },
  reprendre: {
    titre: 'Import from the DS',
    /** On n'a pas encore regardé les volumes. */
    attente: 'from the R4 card, a folder or Wi-Fi',
    carte: (n: number) => `R4 card plugged in: ${n} song${s(n)}`,
    sansCarte: 'no card: a folder or Wi-Fi works too',
  },
  ouvrir: { titre: 'Open a file', quoi: 'an .atelier', touche: '⌘O' },
  morceaux: 'Your songs',
  derniers: 'the last six',
  aucun: 'None yet: start a song.',
  aujourdhui: 'today',
  hier: 'yesterday',
  enLecture: '…',
  illisible: 'unreadable',
  tempoEtTon: (tempo: string, ton: string) => `${tempo} BPM · ${ton}`,
  ouvrirLe: (nom: string) => `Open ${nom}`,
  ecouterLe: (nom: string) => `Open and play ${nom}`,
  liste: 'Recent songs',
  manettes: {
    deux: { qui: 'APC mini and MiniLab 3 plugged in', role: 'the APC writes, the MiniLab plays' },
    apc: { qui: 'APC mini plugged in', role: 'it writes' },
    minilab: { qui: 'MiniLab 3 plugged in', role: 'it plays' },
    aucune: { qui: 'No controller', role: 'everything works with the mouse' },
  },
  espace: 'Space: play the selected song',
} as const;

export const REPRENDRE = {
  titre: 'Import from the DS',
  source: 'Where the songs come from',
  carte: 'R4 card',
  dossier: 'A folder',
  autreDossier: 'Other folder',
  intacte: 'The card is never changed',
  dossierIntact: 'The folder is never changed',
  fermer: 'Close',
  carteDe: 'R4 card',
  chemin: 'takotakt / projets',
  pasDeCarte: 'No card',
  branche: 'Plug in the R4 card, choose a folder, or send a song over Wi-Fi.',
  choisisUnDossier: 'Choose a folder of DS songs (.sds).',
  aucun: 'No DS songs here.',
  projets: (n: number) => `${n} song${s(n)}`,
  liste: 'DS songs',
  colonnes: { nom: 'Song', tempo: 'Tempo', ton: 'Key', scenes: 'Scenes', date: 'Modified' },
  enLecture: '…',
  illisible: 'Unreadable',
  scenes: (n: number) => (n === 0 ? 'no scene' : `${n} scene${s(n)}`),
  detail: (fichier: string, tempo: string, ton: string, scenes: string) =>
    `${fichier} · ${tempo} BPM · ${ton} · ${scenes}`,
  ecouter: 'Listen',
  arreter: 'Stop',
  accords: 'Progression',
  arrivent: 'Its sounds come along',
  explication:
    'As is: the exact sound of the console. Pushed: the same, through the Atelier engine, wider and cleaner.',
  pousse: 'pushed',
  telQuel: 'as is',
  kitDs: 'DS kit',
  pied: 'Its chords, steps and scenes arrive as they are.',
  mesures: (n: string) => `${n} bar${n === '1' ? '' : 's'}`,
  temps: (n: number) => `${n} beat${s(n)}`,
  /** Le nom de l'opération qui remet les coupures à zéro. */
  toutEntendre: 'unmute all',
  reprendre: 'Import this song',
} as const;
