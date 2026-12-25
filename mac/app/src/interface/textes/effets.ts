// TakoTakt Atelier : les textes de l'écran Effets (S24). Les noms des effets, des familles, des réglages
// et des choix viennent du registre.

export const EFFETS = {
  ecran: 'Effects',
  chaine: 'Effects chain',
  /** Un module : sa place (1 à 8) et son nom. */
  module: (rang: number, nom: string) => `${rang} · ${nom}`,
  emplacement: (rang: number) => `Slot ${rang}`,
  vide: 'Drag an effect here',
  choisir: (rang: number) => `Choose the effect for slot ${rang}`,
  bibliotheque: 'Effects',
  poser: (nom: string) => `Add ${nom}`,
  poignee: (nom: string) => `Move ${nom}`,
  /** Ce qu'un lecteur d'écran dit de la poignée. */
  comment:
    'Drag to another slot. Left and right arrows: one step over; up and down: one row. Delete removes. ' +
    'Enter opens the menu.',
  retirer: (nom: string) => `Remove ${nom}`,
  menu: {
    nom: (effet: string) => `What to do with ${effet}`,
    couper: 'Turn off',
    allumer: 'Turn on',
    avant: 'Move earlier',
    apres: 'Move later',
    retirer: 'Remove',
    /** Une bascule qui n'a pas de cellule : cochée ou non. */
    bascule: (nom: string, mise: boolean) => `${nom}: ${mise ? 'on' : 'off'}`,
  },
  /** Ce qui vient de se faire. */
  remplace: (avant: string, apres: string) => `${apres} replaces ${avant}`,
  plein: 'All eight slots are taken',
  coteDs: 'DS side: no effect',
  coteDsDit: 'This track plays on the DS console: its effects aren’t heard.',
  baisse: (nom: string) => `${nom}: how much it turns the sound down`,
  point: (nom: string, rang: number) => `${nom} ${rang}`,
  /** Les écrits des dessins. */
  dessin: {
    gauche: 'L',
    droite: 'R',
    cent: '100',
    mille: '1k',
    dixMille: '10k',
  },
} as const;
