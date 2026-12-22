// TakoTakt Atelier : les textes de l'écran Modulation (S22). Un réglage, un choix, une source, un but de la
// grille portent déjà leur nom dans le registre (mac/contrats/) : ils ne se répètent pas ici.

export const MODULATION = {
  ecran: 'Modulation',
  sansBut: '—',
  lfo: {
    choisir: 'Le LFO montré',
    ecran: (nom: string) => `${nom}, sur un cycle`,
    point: (rang: number) => `Point ${rang} du dessin`,
    forme: (nom: string) => `Forme : ${nom}`,
    aimant: 'La grille du dessin',
    grilles: ['Libre', '1/4', '1/8', '1/16', '1/32'],
    dessiner: 'Dessiner',
  },
  suiveur: {
    ecran: (source: string) => `Ce que le suiveur tire de : ${source}`,
    vers: 'Vers',
    etVers: 'Et vers',
    choisirSource: 'Ce que le suiveur écoute',
    choisirBut: 'Vers quoi mener le suiveur',
  },
  lien: {
    aucun: 'Aucun fil ici',
    poser: 'Clic sur une case de la grille',
    ecran: (source: string, but: string) => `${source} vers ${but}`,
    retirer: 'Retirer ce fil',
    /** Ce que le bas de l'écran dit de son axe, quand la source est un LFO calé d'une mesure. */
    uneMesure: 'une mesure',
    uneNote: 'une note',
  },
  grille: {
    nom: 'Grille des modulations',
    vues: ['Sources', 'Macros'],
    vue: 'Les lignes de la grille',
    croisement: (source: string, groupe: string, colonne: string) => `${source} vers ${groupe}, ${colonne}`,
    valeur: (v: string) => ` : ${v} %`,
    macro: (n: number) => `Macro ${n}`,
    ailleurs: (n: number) => (n > 1 ? `${n} fils ailleurs` : '1 fil ailleurs'),
    ailleursNom: 'Les fils hors de la grille',
    pleine: 'La table des fils est pleine',
  },
  batterie: {
    titre: 'La batterie n’a ni LFO ni grille',
    detail: 'Ses fûts sont réglés dans l’onglet Son. Le suiveur, lui, écoute.',
  },
} as const;
