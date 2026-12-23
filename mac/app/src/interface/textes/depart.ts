// TakoTakt Atelier : les textes du départ et de la reprise d'un morceau de la DS (S68). Ceux de l'ancien écran
// Importer restent les siens (importer.ts) : les planches en disent d'autres.
const s = (n: number): string => (n > 1 ? 's' : '');

export const DEPART = {
  etiquette: 'Le départ',
  titre: 'Un morceau, tout de suite.',
  sous: 'Des accords, cinq pistes, des scènes. Rien d’autre à apprendre.',
  nouveau: { titre: 'Nouveau morceau', quoi: 'vide, 120 BPM, le kit de départ', touche: '⌘N' },
  reprendre: {
    titre: 'Reprendre un morceau de la DS',
    /** On n'a pas encore regardé les volumes. */
    attente: 'depuis la carte R4, ou un dossier',
    carte: (n: number) => `la carte R4 est branchée : ${n} projet${s(n)}`,
    sansCarte: 'pas de carte : un dossier convient aussi',
  },
  ouvrir: { titre: 'Ouvrir un fichier', quoi: 'un .atelier', touche: '⌘O' },
  morceaux: 'Tes morceaux',
  derniers: 'les six derniers',
  aucun: 'Aucun pour l’instant : commence un morceau.',
  aujourdhui: 'aujourd’hui',
  hier: 'hier',
  enLecture: '…',
  illisible: 'illisible',
  tempoEtTon: (tempo: string, ton: string) => `${tempo} BPM · ${ton}`,
  ouvrirLe: (nom: string) => `Ouvrir ${nom}`,
  ecouterLe: (nom: string) => `Ouvrir et écouter ${nom}`,
  liste: 'Les derniers morceaux',
  manettes: {
    deux: { qui: 'APC mini et MiniLab 3 branchés', role: 'l’APC écrit, le MiniLab joue' },
    apc: { qui: 'APC mini branché', role: 'il écrit' },
    minilab: { qui: 'MiniLab 3 branché', role: 'il joue' },
    aucune: { qui: 'Aucun contrôleur', role: 'tout se fait à la souris' },
  },
  espace: 'Espace : écouter le morceau choisi',
} as const;

export const REPRENDRE = {
  titre: 'Reprendre un morceau de la DS',
  source: 'D’où viennent les projets',
  carte: 'La carte R4',
  dossier: 'Un dossier',
  autreDossier: 'Autre dossier',
  intacte: 'La carte n’est jamais modifiée',
  dossierIntact: 'Le dossier n’est jamais modifié',
  fermer: 'Fermer',
  carteDe: 'Carte de la R4',
  chemin: 'takotakt / projets',
  pasDeCarte: 'Pas de carte',
  branche: 'Branche la carte de la R4, ou choisis un dossier.',
  choisisUnDossier: 'Choisis un dossier de projets de la DS (.sds).',
  aucun: 'Aucun projet de la DS ici.',
  projets: (n: number) => `${n} projet${s(n)}`,
  liste: 'Projets de la DS',
  colonnes: { nom: 'Projet', tempo: 'Tempo', ton: 'Tonalité', scenes: 'Scènes', date: 'Modifié' },
  enLecture: '…',
  illisible: 'Illisible',
  scenes: (n: number) => (n === 0 ? 'aucune scène' : `${n} scène${s(n)}`),
  detail: (fichier: string, tempo: string, ton: string, scenes: string) =>
    `${fichier} · ${tempo} BPM · ${ton} · ${scenes}`,
  ecouter: 'Écouter',
  arreter: 'Arrêter',
  accords: 'La progression',
  arrivent: 'Ses sons arrivent',
  explication:
    'Tels quels : le son exact de la console. Poussés : le même, par le moteur de l’Atelier, plus large et plus propre.',
  pousse: 'poussé',
  telQuel: 'tel quel',
  kitDs: 'Kit de la DS',
  pied: 'Ses accords, ses pas et ses scènes arrivent tels quels.',
  mesures: (n: string) => `${n} mes.`,
  temps: (n: number) => `${n} t.`,
  /** Le nom de l'opération qui remet les coupures à zéro. */
  toutEntendre: 'tout entendre',
  reprendre: 'Reprendre ce morceau',
} as const;
