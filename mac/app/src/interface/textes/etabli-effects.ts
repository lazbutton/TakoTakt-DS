// TakoTakt Atelier : les textes de la chaîne d'effets (S424), à SOUND › EFFECTS et à MIX. En anglais ; ce sont les
// dessins qui les mettent en capitales. À l'écran on écrit « plugin », jamais le nom d'une marque.
export const CHAINE = {
  /** Les deux écrans. */
  chaine: 'Chain',
  effet: 'Effect',
  /** La feuille : tous les effets. */
  feuille: 'Effects',
  ajouter: 'Add an effect',
  changer: 'Change',
  retirer: 'Remove',
  retirerDit: (nom: string): string => `Remove ${nom}`,
  /** L'effet s'entend ; éteint, il laisse passer le son. */
  allume: 'On',
  allumeDit: (nom: string): string => `${nom}, on or off`,
  vide: 'Empty',
  /** Un plugin du Mac, dans une app où il n'y en a pas. */
  surLeMac: 'On Mac only',
  /** Un plugin qui n'a pas de nom. */
  plugin: 'Plugin',
} as const;
