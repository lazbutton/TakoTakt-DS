// TakoTakt Atelier : les textes de l'écran Modulation (S22). Un réglage, un choix, une source, un but de la
// grille portent déjà leur nom dans le registre (mac/contrats/) : ils ne se répètent pas ici.

export const MODULATION = {
  ecran: 'Modulation',
  sansBut: '—',
  lfo: {
    choisir: 'LFO shown',
    ecran: (nom: string) => `${nom}, over one cycle`,
    point: (rang: number) => `Drawing point ${rang}`,
    forme: (nom: string) => `Shape: ${nom}`,
    aimant: 'Drawing grid',
    grilles: ['Free', '1/4', '1/8', '1/16', '1/32'],
    dessiner: 'Draw',
  },
  suiveur: {
    ecran: (source: string) => `What the follower takes from: ${source}`,
    vers: 'To',
    etVers: 'And to',
    choisirSource: 'What the follower listens to',
    choisirBut: 'Where to send the follower',
  },
  lien: {
    aucun: 'No route here',
    poser: 'Click a cell of the grid',
    ecran: (source: string, but: string) => `${source} to ${but}`,
    retirer: 'Remove this route',
    /** Ce que le bas de l'écran dit de son axe, quand la source est un LFO calé d'une mesure. */
    uneMesure: 'one bar',
    uneNote: 'one note',
  },
  grille: {
    nom: 'Modulation grid',
    vues: ['Sources', 'Macros'],
    vue: 'Grid rows',
    croisement: (source: string, groupe: string, colonne: string) => `${source} to ${groupe}, ${colonne}`,
    valeur: (v: string) => `: ${v}%`,
    macro: (n: number) => `Macro ${n}`,
    ailleurs: (n: number) => (n > 1 ? `${n} routes elsewhere` : '1 route elsewhere'),
    ailleursNom: 'Routes outside the grid',
    pleine: 'The routing table is full',
  },
  batterie: {
    titre: 'Drums have no LFO or grid',
    detail: 'Each drum is set in the Sound tab. The follower still listens.',
  },
} as const;
