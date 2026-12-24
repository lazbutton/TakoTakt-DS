// TakoTakt Atelier : les menus de macOS et leurs raccourcis (S27). Du texte seul, lu par le processus
// principal (qui fait le menu) et par la fenêtre (qui les montre dans Réglages) : une commande ne
// s'écrit qu'ici.

/** Ce qu'un menu demande à la fenêtre : son nom dans le menu et, s'il en a un, son raccourci d'Electron. */
export const COMMANDES = {
  apropos: { nom: 'À propos de TakoTakt Atelier', raccourci: null },
  reglages: { nom: 'Réglages…', raccourci: 'CmdOrCtrl+,' },
  nouveau: { nom: 'Nouveau projet', raccourci: 'CmdOrCtrl+N' },
  ouvrir: { nom: 'Ouvrir…', raccourci: 'CmdOrCtrl+O' },
  enregistrer: { nom: 'Enregistrer', raccourci: 'CmdOrCtrl+S' },
  'enregistrer-sous': { nom: 'Enregistrer sous…', raccourci: 'Shift+CmdOrCtrl+S' },
  importer: { nom: 'Importer de la DS…', raccourci: 'Shift+CmdOrCtrl+I' },
  exporter: { nom: 'Exporter en WAV…', raccourci: 'CmdOrCtrl+E' },
  annuler: { nom: 'Annuler', raccourci: 'CmdOrCtrl+Z' },
  refaire: { nom: 'Refaire', raccourci: 'Shift+CmdOrCtrl+Z' },
  dupliquer: { nom: 'Dupliquer les pas', raccourci: 'CmdOrCtrl+D' },
  lire: { nom: 'Lire ou arrêter', raccourci: null },
  // Les deux modes de la fenêtre, et ce qui s'y déplie. Leurs identifiants sont ceux des lieux de la fenêtre d'avant,
  // où chacun mène toujours : Composer, Jouer, Sculpter, Mixer.
  composer: { nom: 'Compo', raccourci: 'CmdOrCtrl+1' },
  jouer: { nom: 'Live', raccourci: 'CmdOrCtrl+2' },
  sculpter: { nom: 'Le son en grand', raccourci: 'CmdOrCtrl+3' },
  mixer: { nom: 'Le mixage', raccourci: 'CmdOrCtrl+4' },
  accords: { nom: 'Les accords', raccourci: 'CmdOrCtrl+5' },
  /** De la fenêtre d'avant seulement : son entrée ne se montre plus, ⌘5 y passe toujours de l'un à l'autre. */
  mode: { nom: 'Simple ou complet', raccourci: null },
  controleurs: { nom: 'Contrôleurs', raccourci: null },
  // Toute l'interface, cran par cran (principal/fenetre.ts) : la page n'en reçoit que ce que la fenêtre refuse.
  grossir: { nom: 'Tout grossir', raccourci: 'CmdOrCtrl+Plus' },
  reduire: { nom: 'Tout réduire', raccourci: 'CmdOrCtrl+-' },
  'taille-normale': { nom: 'Taille d’origine', raccourci: 'CmdOrCtrl+0' },
  // La fenêtre à deux modes, ou celle des quatre lieux, d'avant elle (mac/PLAN-COMPO.md), jusqu'à ce qu'on la retire.
  fenetre: { nom: 'Changer de fenêtre : Compo et Live, ou celle d’avant', raccourci: null },
} as const satisfies Record<string, { nom: string; raccourci: string | null }>;

export type CommandeMenu = keyof typeof COMMANDES;

export const estUnGrossissement = (c: CommandeMenu): boolean =>
  c === 'grossir' || c === 'reduire' || c === 'taille-normale';
/** Ce que dit la page d'un cran refusé. */
export const GROSSISSEMENT = {
  auPlus: 'L’interface ne peut pas grossir davantage dans cette fenêtre.',
  auMoins: 'L’interface est déjà à sa taille d’origine.',
} as const;

/** Les menus eux-mêmes, et ce que macOS fait seul. */
export const MENUS = {
  masquer: 'Masquer TakoTakt Atelier',
  masquerAutres: 'Masquer les autres',
  toutAfficher: 'Tout afficher',
  quitter: 'Quitter TakoTakt Atelier',
  fichier: 'Fichier',
  fermer: 'Fermer la fenêtre',
  edition: 'Édition',
  couper: 'Couper',
  copier: 'Copier',
  coller: 'Coller',
  toutSelectionner: 'Tout sélectionner',
  morceau: 'Morceau',
  affichage: 'Présentation',
  pleinEcran: 'Plein écran',
  outils: 'Outils de développement',
  fenetre: 'Fenêtre',
  placerDansLeDock: 'Placer dans le Dock',
  reduireAgrandir: 'Réduire/agrandir',
} as const;
