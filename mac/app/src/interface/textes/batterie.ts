// TakoTakt Atelier : les textes de l'écran Batterie (S23). Le nom d'un fût, d'un modèle, d'un réglage et de ses
// choix sont dans le registre (mac/contrats/) : ils ne se répètent pas ici.
import { FINE } from '../../gen/registre';

export const BATTERIE_TEXTES = {
  ecran: 'Batterie',
  forme: {
    nom: (fut: string) => `Forme du son : ${fut}`,
    corps: 'Corps',
    claque: 'Claque',
    bruit: 'Bruit',
    hauteur: 'Hauteur',
    ms: (n: number) => (n === 0 ? '0' : `${n}${FINE}ms`),
  },
  modeles: (fut: string) => `Modèle du fût ${fut}`,
  sortes: {
    nom: 'Comment ce son est rejoué',
    noms: ['Tel quel', 'Couches'],
  },
  ds: {
    titre: 'Son de la DS',
    mention: 'Tel quel, comme la DS',
  },
  /** Pourquoi une cellule de la couleur est grise. */
  muette: {
    telQuel: 'La DS joue ce son sans la couleur : tourner ce réglage la lui donne',
    eteinte: 'La couleur est éteinte',
    velocite: 'Tel quel, la vélocité suit la loi de la DS',
  },
  jeu: {
    titre: 'Jeu',
    scenes: 'Scènes',
    joueDans: (fut: string, scene: string) => `${fut} joue dans ${scene}`,
    scene: (n: number) => `Scène ${n}`,
  },
  pages: (module: string) => `Réglages en plus : ${module}`,
  poignees: {
    chute: 'Chute de la hauteur',
    vitesse: 'Vitesse de la chute',
    saturation: 'Saturation',
  },
  grille: {
    nom: 'Pas de la batterie',
    pas: (fut: string, n: number) => `${fut}, pas ${n}`,
    velocite: (v: number) => `vélocité ${v}`,
    chance: (v: number) => `chance ${v}${FINE}%`,
    roulement: (n: number) => `roulement ×${n}`,
    futs: (fut: string, modele: string) => `${fut}, ${modele}`,
    couper: (fut: string) => `Couper ${fut}`,
    menu: (fut: string, n: number) => `Le pas ${n} de ${fut}`,
    options: [
      `Chance 100${FINE}%`,
      `Chance 75${FINE}%`,
      `Chance 50${FINE}%`,
      `Chance 25${FINE}%`,
      'Un coup',
      'Deux coups',
      'Trois coups',
      'Quatre coups',
    ],
  },
} as const;
