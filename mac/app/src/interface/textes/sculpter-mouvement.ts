// TakoTakt Atelier : les textes des pages Mouvement et Effets de Sculpter (S78). Un réglage, un choix, un effet portent
// déjà leur nom dans le registre ; on ne redit ici que ce qui s'écrit autrement. Les mots des anciens écrans Modulation
// et Effets viennent de leurs fichiers (textes/modulation.ts, textes/effets.ts).

export const MOUVEMENT = {
  nom: 'Mouvement',
  lfo: {
    /** « LFO 1 ». */
    nom: (n: number) => `LFO ${n}`,
    autre: 'Le troisième LFO montré',
    note: {
      libre: 'libre',
      tempo: 'au tempo',
      lent: 'lent',
      rapide: 'rapide',
      dessine: 'dessiné',
      hasard: 'au hasard',
    },
    /** Le huitième réglage : le sens de tous les fils qui partent de ce LFO. */
    sens: {
      nom: 'Sens',
      choix: ['+', '±'],
      mixte: 'mixte',
      sansFil: '—',
      pourquoi: 'Aucun fil ne part de ce LFO',
    },
  },
  enveloppe: {
    /** Les enveloppes et le suiveur, dans l'ordre du menu. */
    noms: { env_mod: 'Enveloppe', env_filtre: 'Env. filtre', env_ampli: 'Env. ampli', suiveur: 'Suiveur' },
    notes: {
      env_mod: 'une fois par note',
      env_filtre: 'celle du filtre',
      env_ampli: 'celle du volume',
      suiveur: 'il suit une piste',
    },
    menu: ['Enveloppe', 'Enveloppe du filtre', 'Enveloppe du volume', 'Suiveur'],
    autre: 'L’enveloppe montrée',
    /** Le réglage que la planche ne dessine pas : la courbe de la seule attaque. */
    courbeAttaque: 'Att.',
    maintien: 'Maintien',
  },
  batterie: 'La batterie n’a ni LFO ni enveloppe : le suiveur et les fils la font bouger.',
  fils: {
    titre: 'Les fils',
    combien: (n: number, sur: number) => `${n} sur ${sur}`,
    lier: 'Lier',
    colonnes: { qui: 'Qui', quoi: 'Fait bouger', combien: 'De combien' },
    aucun: 'Aucun fil',
    ligne: (qui: string, quoi: string) => `${qui} vers ${quoi}`,
    quantite: (qui: string, quoi: string) => `${qui} vers ${quoi} : de combien`,
    reglages: (qui: string, quoi: string) => `Réglages du fil ${qui} vers ${quoi}`,
    retirer: 'Retirer le fil',
    fermer: 'Fermer',
    source: 'Qui fait bouger',
    cible: 'Faire bouger',
    toucher: 'Un réglage à toucher…',
    deja: 'Ce fil est déjà posé',
    pleine: 'La table des fils est pleine',
    /** Les noms courts des réglages les plus liés, à la façon de la planche. */
    cibles: {
      'osc1.fin': 'Hauteur',
      'osc2.fin': 'Hauteur 2',
      'osc3.fin': 'Hauteur 3',
      'osc1.quantite': 'Onde de l’osc. 1',
      'osc2.quantite': 'Onde de l’osc. 2',
      'osc3.position': 'Position de l’osc. 3',
      'melange.osc1': 'Niveau de l’osc. 1',
      'melange.osc2': 'Niveau de l’osc. 2',
      'melange.osc3': 'Niveau de l’osc. 3',
    } as Readonly<Record<string, string>>,
    /** « Coupure 1 ». */
    deModule: (nom: string, numero: string) => `${nom} ${numero}`,
  },
} as const;

export const EFFETS_SCULPTER = {
  chaine: 'La chaîne des effets',
  libre: 'Libre',
  parmi: (n: number) => `un effet parmi ${n}`,
  emplacement: (n: number, nom: string) => `Emplacement ${n} : ${nom}`,
  melange: 'Mélange',
  dose: (nom: string) => `Mélange de ${nom}`,
  allumer: (nom: string) => `${nom} : allumer ou couper`,
  menu: (nom: string) => `${nom} : le menu`,
  actions: {
    couper: 'Couper',
    allumer: 'Allumer',
    remplacer: 'Remplacer…',
    avant: 'Avancer d’un emplacement',
    apres: 'Reculer d’un emplacement',
    retirer: 'Retirer',
  },
  choisir: (n: number) => `Choisir l’effet de l’emplacement ${n}`,
  vide: 'Cet emplacement est libre. Un clic sur sa carte propose les effets.',
  ecran: (nom: string) => `${nom} : ce qu’il fait du son`,
  rangees: {
    reglages: 'Réglages',
    reste: 'Le reste',
    dose: 'et sa dose',
    suite: 'la suite',
    bandes12: 'Bandes 1, 2',
    bandes34: 'Bandes 3, 4',
  },
  egaliseur: {
    /** Les noms des types de bande, plus courts que ceux du registre : on voit à la courbe s'il est haut ou bas. */
    types: ['Plateau', 'Cloche', 'Plateau', 'Coupe-bas', 'Coupe-haut'],
    notes: ['plateau bas', 'cloche', 'plateau haut', 'coupe-bas', 'coupe-haut'],
    bande: (n: number) => `Bande ${n}`,
    coupeBas: 'Coupe-bas',
    frequences: [
      [50, '50'],
      [100, '100'],
      [200, '200'],
      [500, '500'],
      [1000, '1k'],
      [2000, '2k'],
      [5000, '5k'],
      [10000, '10k'],
    ] as readonly (readonly [number, string])[],
    gains: [
      [12, '+12'],
      [6, '+6'],
      [0, '0 dB'],
      [-6, '−6'],
      [-12, '−12'],
    ] as readonly (readonly [number, string])[],
    ecran: 'L’égaliseur : sa courbe et ses quatre bandes, sur le spectre du son',
  },
} as const;
