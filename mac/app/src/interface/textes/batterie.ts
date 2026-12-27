// TakoTakt Atelier : les textes de l'écran Batterie (S23). Le nom d'un fût, d'un modèle, d'un réglage et de ses
// choix sont dans le registre (mac/contrats/) : ils ne se répètent pas ici.
import { FINE } from '../../gen/registre';

export const BATTERIE_TEXTES = {
  ecran: 'Drums',
  forme: {
    nom: (fut: string) => `Sound shape: ${fut}`,
    corps: 'Body',
    claque: 'Click',
    bruit: 'Noise',
    hauteur: 'Pitch',
    ms: (n: number) => (n === 0 ? '0' : `${n}${FINE}ms`),
  },
  modeles: (fut: string) => `${fut} model`,
  sortes: {
    nom: 'How this sound is replayed',
    noms: ['As is', 'Layers'],
  },
  ds: {
    titre: 'DS sound',
    mention: 'As is, like the DS',
  },
  /** Pourquoi une cellule de la couleur est grise. */
  muette: {
    telQuel: 'The DS plays this sound without color: turning this setting adds it',
    eteinte: 'Color is off',
    velocite: 'As is, velocity follows the DS law',
  },
  jeu: {
    titre: 'Mode',
    scenes: 'Scenes',
    joueDans: (fut: string, scene: string) => `${fut} plays in ${scene}`,
    scene: (n: number) => `Scene ${n}`,
  },
  pages: (module: string) => `More settings: ${module}`,
  poignees: {
    chute: 'Pitch drop',
    vitesse: 'Drop rate',
    saturation: 'Drive',
  },
  grille: {
    nom: 'Drum steps',
    pas: (fut: string, n: number) => `${fut}, step ${n}`,
    velocite: (v: number) => `velocity ${v}`,
    chance: (v: number) => `chance ${v}%`,
    roulement: (n: number) => `roll ×${n}`,
    futs: (fut: string, modele: string) => `${fut}, ${modele}`,
    couper: (fut: string) => `Mute ${fut}`,
    menu: (fut: string, n: number) => `Step ${n} of ${fut}`,
    options: [
      'Chance 100%',
      'Chance 75%',
      'Chance 50%',
      'Chance 25%',
      'One hit',
      'Two hits',
      'Three hits',
      'Four hits',
    ],
  },
} as const;
