// TakoTakt Atelier : les textes de l'écran Effets (S24). Les noms des effets, des familles, des réglages
// et des choix viennent du registre.

export const EFFETS = {
  ecran: 'Effets',
  chaine: 'La chaîne d’effets',
  /** Un module : sa place (1 à 8) et son nom. */
  module: (rang: number, nom: string) => `${rang} · ${nom}`,
  emplacement: (rang: number) => `Emplacement ${rang}`,
  vide: 'Glisse un effet ici',
  choisir: (rang: number) => `Choisir l’effet de l’emplacement ${rang}`,
  bibliotheque: 'Les effets',
  poser: (nom: string) => `Poser ${nom}`,
  poignee: (nom: string) => `Déplacer ${nom}`,
  /** Ce qu'un lecteur d'écran dit de la poignée. */
  comment:
    'Glisser vers un autre emplacement. Flèches de côté : d’un cran ; haut et bas : de rangée. Suppr retire. ' +
    'Entrée ouvre le menu.',
  retirer: (nom: string) => `Retirer ${nom}`,
  menu: {
    nom: (effet: string) => `Que faire de ${effet}`,
    couper: 'Couper',
    allumer: 'Allumer',
    avant: 'Déplacer avant',
    apres: 'Déplacer après',
    retirer: 'Retirer',
    /** Une bascule qui n'a pas de cellule : cochée ou non. */
    bascule: (nom: string, mise: boolean) => `${nom} : ${mise ? 'oui' : 'non'}`,
  },
  /** Ce qui vient de se faire. */
  remplace: (avant: string, apres: string) => `${apres} remplace ${avant}`,
  plein: 'Les huit emplacements sont pris',
  coteDs: 'Côté DS : sans effet',
  coteDsDit: 'Cette piste joue par la console DS : ses effets ne s’entendent pas.',
  baisse: (nom: string) => `${nom} : de combien il baisse le son`,
  point: (nom: string, rang: number) => `${nom} ${rang}`,
  /** Les écrits des dessins. */
  dessin: {
    gauche: 'G',
    droite: 'D',
    cent: '100',
    mille: '1k',
    dixMille: '10k',
  },
} as const;
