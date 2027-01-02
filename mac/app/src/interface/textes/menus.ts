// TakoTakt Atelier : les menus de macOS et leurs raccourcis (S27). Du texte seul, lu par le processus
// principal (qui fait le menu) et par la fenêtre (qui les montre dans Réglages) : une commande ne
// s'écrit qu'ici.

/** Ce qu'un menu demande à la fenêtre : son nom dans le menu et, s'il en a un, son raccourci d'Electron. */
export const COMMANDES = {
  apropos: { nom: 'About TakoTakt Atelier', raccourci: null },
  reglages: { nom: 'Settings…', raccourci: 'CmdOrCtrl+,' },
  nouveau: { nom: 'New song', raccourci: 'CmdOrCtrl+N' },
  ouvrir: { nom: 'Open…', raccourci: 'CmdOrCtrl+O' },
  enregistrer: { nom: 'Save', raccourci: 'CmdOrCtrl+S' },
  'enregistrer-sous': { nom: 'Save as…', raccourci: 'Shift+CmdOrCtrl+S' },
  importer: { nom: 'Import from the DS…', raccourci: 'Shift+CmdOrCtrl+I' },
  exporter: { nom: 'Export as WAV…', raccourci: 'CmdOrCtrl+E' },
  annuler: { nom: 'Undo', raccourci: 'CmdOrCtrl+Z' },
  refaire: { nom: 'Redo', raccourci: 'Shift+CmdOrCtrl+Z' },
  dupliquer: { nom: 'Duplicate steps', raccourci: 'CmdOrCtrl+D' },
  // Le point de retour de la nouvelle fenêtre (son drapeau, à gauche de « défaire »).
  'point-poser': { nom: 'Set return point', raccourci: null },
  'point-revenir': { nom: 'Back to return point', raccourci: null },
  lire: { nom: 'Play or stop', raccourci: null },
  // Le tour en six gestes (interface/bureau/tour/, S829) : il vit dans la nouvelle fenêtre.
  tour: { nom: 'Take the tour', raccourci: null },
  // Les deux modes de la fenêtre, et ce qui s'y déplie.
  composer: { nom: 'Compo', raccourci: 'CmdOrCtrl+1' },
  jouer: { nom: 'Live', raccourci: 'CmdOrCtrl+2' },
  sculpter: { nom: 'Shape', raccourci: 'CmdOrCtrl+3' },
  mixer: { nom: 'Mixer', raccourci: 'CmdOrCtrl+4' },
  accords: { nom: 'Chords', raccourci: 'CmdOrCtrl+5' },
  controleurs: { nom: 'Controllers', raccourci: null },
  // La petite fenêtre des dessins du Pupitre (interface/pupitre/).
  mini: { nom: 'Mini screen', raccourci: 'CmdOrCtrl+6' },
  // Les mêmes, en grand, sur un iPad (src/aquarium/) : Réglages › iPad.
  ipad: { nom: 'iPad screen…', raccourci: 'CmdOrCtrl+7' },
  // L'établi, la page de l'iPhone et de l'iPad, par-dessus la fenêtre (interface/etabli/, S410).
  etabli: { nom: 'Pocket layout', raccourci: null },
  // Les deux fenêtres (S601) : la nouvelle (interface/bureau/) et celle d'avant (interface/modes/).
  'fenetre-neuve': { nom: 'New window', raccourci: null },
  'fenetre-classique': { nom: 'Classic window', raccourci: null },
  // Dans la nouvelle, la page d'avant COMPOSE : COMPO et SOUND (S832).
  'page-classique': { nom: 'Classic page', raccourci: null },
  // Toute l'interface, cran par cran (principal/fenetre.ts) : la page n'en reçoit que ce que la fenêtre refuse.
  grossir: { nom: 'Zoom in', raccourci: 'CmdOrCtrl+Plus' },
  reduire: { nom: 'Zoom out', raccourci: 'CmdOrCtrl+-' },
  'taille-normale': { nom: 'Actual size', raccourci: 'CmdOrCtrl+0' },
  // Ce qui sort de l'écran y revient (S200) : l'interrupteur de la barre, etat/modes.svelte.ts.
  expert: { nom: 'Expert', raccourci: 'Alt+CmdOrCtrl+E' },
} as const satisfies Record<string, { nom: string; raccourci: string | null }>;

export type CommandeMenu = keyof typeof COMMANDES;

interface LieuDuMenu {
  readonly lieu: string;
  readonly nom: string;
  readonly raccourci: string;
}
export type LieuxDuMenu = Readonly<Partial<Record<CommandeMenu, LieuDuMenu>>>;
/** Les lieux de la nouvelle fenêtre, dans l'ordre de sa barre : les mêmes commandes, sous leurs noms. */
export const LIEUX_DU_MENU = {
  composer: { lieu: 'compose', nom: 'Compose', raccourci: 'CmdOrCtrl+1' },
  mixer: { lieu: 'mix', nom: 'Mix', raccourci: 'CmdOrCtrl+2' },
  jouer: { lieu: 'live', nom: 'Live', raccourci: 'CmdOrCtrl+3' },
} as const satisfies LieuxDuMenu;
/** Et ceux de sa page d'avant, « Classic page ». */
export const LIEUX_CLASSIQUES_DU_MENU = {
  composer: { lieu: 'compo', nom: 'Compo', raccourci: 'CmdOrCtrl+1' },
  sculpter: { lieu: 'sound', nom: 'Sound', raccourci: 'CmdOrCtrl+2' },
  mixer: { lieu: 'mix', nom: 'Mix', raccourci: 'CmdOrCtrl+3' },
  jouer: { lieu: 'live', nom: 'Live', raccourci: 'CmdOrCtrl+4' },
} as const satisfies LieuxDuMenu;
/** La page montrée est celle d'avant : elle a COMPO. */
export const estClassique = ({ neuve, lieux }: FenetreMontree): boolean =>
  neuve && lieux.includes(LIEUX_CLASSIQUES_DU_MENU.composer.lieu);
/** Ce que la page dit d'elle au menu : laquelle des deux fenêtres elle montre, et les lieux qu'elle sait ouvrir. */
export interface FenetreMontree {
  readonly neuve: boolean;
  readonly lieux: readonly string[];
}

export const estUnGrossissement = (c: CommandeMenu): boolean =>
  c === 'grossir' || c === 'reduire' || c === 'taille-normale';
/** Ce que dit la page d'un cran refusé. */
export const GROSSISSEMENT = {
  auPlus: 'The interface can’t get any bigger in this window.',
  auMoins: 'The interface is already at its actual size.',
} as const;

/** Les menus eux-mêmes, et ce que macOS fait seul. */
export const MENUS = {
  masquer: 'Hide TakoTakt Atelier',
  masquerAutres: 'Hide others',
  toutAfficher: 'Show all',
  quitter: 'Quit TakoTakt Atelier',
  fichier: 'File',
  fermer: 'Close window',
  edition: 'Edit',
  couper: 'Cut',
  copier: 'Copy',
  coller: 'Paste',
  toutSelectionner: 'Select all',
  morceau: 'Song',
  affichage: 'View',
  pleinEcran: 'Full screen',
  outils: 'Developer tools',
  fenetre: 'Window',
  placerDansLeDock: 'Minimize',
  reduireAgrandir: 'Zoom',
  aide: 'Help',
} as const;
