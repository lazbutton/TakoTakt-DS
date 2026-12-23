// La feuille Exporter contre grille/Exporter.png : le morceau des maquettes, à Jouer, le morceau entier choisi. Les
// zones sont celles de la feuille, centrée sous la barre (560 de large, de y = 249 à 704) ; derrière, c'est Jouer.
import type { VueGrille } from '../../fenetre/vues';

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Exporter',
    planche: 'grille/Exporter',
    etat: { lieu: 'jouer', feuille: 'exporter' },
    zones: {
      'l’en-tête': { x: 450, y: 258, largeur: 540, hauteur: 44 },
      'le bord gauche': { x: 436, y: 262, largeur: 22, hauteur: 432 },
      'le morceau entier': { x: 458, y: 307, largeur: 524, hauteur: 66 },
      'la boucle': { x: 458, y: 379, largeur: 524, hauteur: 66 },
      'les pistes, une par fichier': {
        x: 458,
        y: 451,
        largeur: 524,
        hauteur: 66,
        permis: 0.05,
        raison: 'les retours Écho et Réverbe sonnent : sept fichiers (le moteur les écrit), la planche en dit cinq',
      },
      'le filet et « Fichier »': { x: 458, y: 522, largeur: 72, hauteur: 58 },
      'le format': {
        x: 532,
        y: 546,
        largeur: 200,
        hauteur: 34,
        permis: 0.07,
        raison: 'le moteur n’écrit pas encore de 16 bits (S63) : 32 bits à sa place',
      },
      'la fréquence': { x: 734, y: 546, largeur: 248, hauteur: 34 },
      'le dossier': { x: 458, y: 585, largeur: 524, hauteur: 36 },
      'les boutons': { x: 458, y: 640, largeur: 524, hauteur: 48 },
    },
  },
];
