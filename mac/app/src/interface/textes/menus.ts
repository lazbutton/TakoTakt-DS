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
  lire: { nom: 'Lire ou arrêter', raccourci: null },
  son: { nom: 'Son', raccourci: 'CmdOrCtrl+1' },
  modulation: { nom: 'Modulation', raccourci: 'CmdOrCtrl+2' },
  effets: { nom: 'Effets', raccourci: 'CmdOrCtrl+3' },
  pas: { nom: 'Pas', raccourci: 'CmdOrCtrl+4' },
  sonotheque: { nom: 'Sonothèque', raccourci: 'CmdOrCtrl+5' },
  mixage: { nom: 'Mixage', raccourci: 'CmdOrCtrl+6' },
  // Les lieux de la nouvelle fenêtre, et son mode : ses raccourcis sont ceux des écrans de l'ancienne.
  composer: { nom: 'Composer', raccourci: 'CmdOrCtrl+1' },
  jouer: { nom: 'Jouer', raccourci: 'CmdOrCtrl+2' },
  sculpter: { nom: 'Sculpter', raccourci: 'CmdOrCtrl+3' },
  mixer: { nom: 'Mixer', raccourci: 'CmdOrCtrl+4' },
  mode: { nom: 'Simple ou complet', raccourci: 'CmdOrCtrl+5' },
  controleurs: { nom: 'Contrôleurs', raccourci: null },
  // L'ancienne interface, ou la nouvelle (mac/PLAN-INTERFACE.md) : la même entrée passe de l'une à l'autre.
  interface: { nom: 'Changer d’interface', raccourci: null },
} as const satisfies Record<string, { nom: string; raccourci: string | null }>;

export type CommandeMenu = keyof typeof COMMANDES;

/** Les entrées de Présentation que n'a pas l'autre interface. */
export const A_L_ANCIENNE = ['son', 'modulation', 'effets', 'pas', 'sonotheque', 'mixage'] as const;
export const A_LA_NOUVELLE = ['composer', 'jouer', 'sculpter', 'mixer', 'mode', 'controleurs'] as const;
/** Les commandes du menu quand c'est cette interface qui est montrée. */
export function commandesDe(laquelle: 'ancienne' | 'nouvelle'): CommandeMenu[] {
  const autres: readonly CommandeMenu[] = laquelle === 'nouvelle' ? A_L_ANCIENNE : A_LA_NOUVELLE;
  return (Object.keys(COMMANDES) as CommandeMenu[]).filter((c) => !autres.includes(c));
}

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
  /** « Changer d'interface » dit où il mène. */
  versLAncienne: 'Revenir à l’ancienne interface',
  versLaNouvelle: 'Passer à la nouvelle interface',
  outils: 'Outils de développement',
  fenetre: 'Fenêtre',
  placerDansLeDock: 'Placer dans le Dock',
  reduireAgrandir: 'Réduire/agrandir',
} as const;
