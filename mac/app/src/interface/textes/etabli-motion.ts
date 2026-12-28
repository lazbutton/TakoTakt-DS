// TakoTakt Atelier : les textes de SOUND › MOTION (S423). En anglais ; ce sont les dessins qui les mettent en capitales.
export const MOTION = {
  /** Au plan, la page de la marionnette ; celle du bateau a le nom de l'étape. */
  plan: 'Link',
  lfos: ['LFO 1', 'LFO 2', 'LFO 3', 'LFO 4'],
  liens: ['Link 1', 'Link 2', 'Link 3', 'Link 4'],
  retirer: 'Remove',
  retirerDit: (lien: string): string => `Remove ${lien}`,
  /** Les quatre liens sont pris : ce que dit le plateau. */
  pleins: 'Links',
  /** Un LFO que rien n'emmène, un lien vide. */
  rien: '-',
  /** Un LFO dessiné à la main, sur le Mac. */
  dessine: 'Drawn',
  hertz: (v: string): string => `${v} Hz`,
  /** D'où part un fil, sous le nom que la marionnette leur donne ; les autres sources gardent celui du registre. */
  sources: {
    env_filtre: 'Filt env',
    molette: 'Wheel',
    toucher: 'Touch',
  } as Readonly<Record<string, string>>,
  /** Ce qu'il mène. */
  buts: {
    coupure: 'Cutoff',
    reso: 'Reso',
    hauteur: 'Pitch',
    onde: 'Wave',
    volume: 'Volume',
    pano: 'Pan',
    largeur: 'Width',
    mordant: 'Drive',
    longueur: 'Decay',
    bruit: 'Noise',
  },
} as const;
