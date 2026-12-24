// TakoTakt Atelier : les textes du panneau du son (S106), à droite de la fenêtre à deux modes. Ce qu'il dit comme le
// dock (FENETRE.dock) et le panneau de Composer (COMPOSER) se lit là : il n'y a ici que ce qui est à lui.
export const COMPO_SON = {
  leSon: 'Le son',
  sculpter: 'Sculpter',
  unPas: 'Un pas',
  /** Les quatre divisions de « motif.division », sans la noire. */
  divisions: ['1/8', '1/8 T', '1/16', '1/32'],
  humain: 'Humain',
  /** La réglette du swing : celui du morceau, ou celui de la piste quand elle a le sien. */
  swingDuMorceau: 'Swing du morceau',
  swingDeLaPiste: 'Swing de la piste',
  /** Un verrou du pas tenu, et ce qui le libère. */
  verrou: (nom: string) => `${nom} : verrouillé sur ce pas`,
  liberer: 'Suppr ou Option-clic : libérer',
  /** Tout ce que le panneau n'a pas la place de montrer du pas et du motif (S114). */
  detail: {
    titre: 'Tout régler',
    ouvrir: 'Tout régler : le pas, ses verrous, le motif',
    fermer: 'Fermer « Tout régler »',
  },
} as const;
