// Les fichiers à soi dans la banque du Mac, en capitales. Le reste de leurs mots est celui de l'iPhone (bras-fichiers.ts).
export const BUREAU_FICHIERS = {
  choisir: 'CHOOSE FOLDER',
  tous: 'ALL',
  /** Le dossier de l'app : ce qu'on a enregistré. */
  prises: 'MY TAKES',
  /** Un rayon sans fichier : on n'a pas encore choisi de dossier, ou il n'en a aucun. */
  aucun: 'CHOOSE A FOLDER OF SOUNDS',
  rien: 'NO SUCH FILE',
  /** Le panneau, avant qu'on ait rien cliqué. */
  cliquer: 'CLICK A FILE TO HEAR IT',
} as const;
