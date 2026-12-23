// Ce que les accords comparent à leur planche : tout le lieu, zone par zone.
import type { VueGrille } from '../../fenetre/vues';

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Accord',
    planche: 'grille/Accord',
    etat: { piste: 0, accord: 1, mesure: 2, lecture: 36 },
    zones: {
      'l’en-tête': { x: 16, y: 340, largeur: 1408, hauteur: 54 },
      'les accords de la tonalité': { x: 16, y: 394, largeur: 1096, hauteur: 124 },
      'les empruntés': { x: 16, y: 518, largeur: 1096, hauteur: 128 },
      'la progression': { x: 16, y: 646, largeur: 1096, hauteur: 122 },
      'sa couleur': { x: 1112, y: 394, largeur: 312, hauteur: 246 },
      'le clavier, les gestes': { x: 1112, y: 640, largeur: 312, hauteur: 128 },
    },
  },
];
