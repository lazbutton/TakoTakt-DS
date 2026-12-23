// TakoTakt Atelier : les textes de l'écran Son (S20) et ceux de la barre du son (cadre/EntetePiste). Un réglage, un
// choix portent déjà leur nom dans le registre.

export const SON = {
  ecran: 'Le son de la piste',
  fil: {
    nom: 'Le fil du son',
    oscillateurs: 'Oscillateurs',
    melange: 'Mélange',
    filtres: 'Filtres',
    ampli: 'Ampli',
    effets: 'Effets',
    sortie: 'Sortie',
    serie: 'en série',
    parallele: 'en parallèle',
    sansFiltre: 'coupés',
    /** Ce qu'un bouton du fil ouvre : le module de cet étage, l'onglet Effets, le mixage. */
    aller: (etage: string) => `${etage} : aller à ses réglages`,
    coteDs: 'La DS joue ce son : ces réglages ne s’entendent pas',
    silence: '−∞',
  },
  osc: {
    /** Les formes, en entier : le registre les abrège pour ses cellules. */
    formes: ['Scie', 'Carré', 'Triangle', 'Sinus', 'Bruit', 'Table'],
    dessin: (osc: string) => `${osc} : son onde`,
    onde: (osc: string) => `${osc} : la forme d’onde`,
    table: (osc: string) => `${osc} : la table d’ondes`,
    plus: (osc: string) => `${osc} : phase, stéréo et autres réglages`,
    moins: (osc: string) => `${osc} : les réglages principaux`,
  },
  melange: {
    titre: 'Mélange',
    plus: 'Mélange : le bruit, le sous-oscillateur et l’ampli',
    suite: 'Mélange : ce que l’unisson empile, et la glisse',
    moins: 'Mélange : les niveaux',
    glisse: 'La glisse : une note qui monte d’une octave',
  },
  filtres: {
    titre: 'Filtres',
    routage: 'Comment les deux filtres se suivent',
    allumer: (n: number) => `Filtre ${n} : allumé ou éteint`,
    coupure: (n: number) => `Coupure du filtre ${n}`,
    voyelle: (n: number) => `Voyelle du filtre ${n}`,
    plus: 'Filtres : le mélange du 1 et la saturation du 2',
    moins: 'Filtres : les réglages principaux',
  },
  enveloppes: {
    titre: 'Enveloppes',
    choisir: 'L’enveloppe qu’on règle',
    courbeAttaque: 'Courbe de l’attaque',
    forme: 'L’enveloppe et ses points',
  },
  lfo: {
    titre: 'LFO',
    choisir: 'Le LFO montré',
    vers: 'Vers',
    aucun: 'Aucun',
  },
} as const;
