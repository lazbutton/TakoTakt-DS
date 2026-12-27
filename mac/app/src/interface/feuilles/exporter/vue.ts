// La feuille Exporter contre grille/Exporter.png : le morceau des maquettes, le morceau entier choisi. Les
// zones sont celles de la feuille, centrée sous la barre (560 de large, de y = 249 à 704).
import type { VueGrille } from '../../galerie/grille/types';

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Exporter',
    planche: 'grille/Exporter',
    etat: { feuille: 'exporter' },
    zones: {
      'l’en-tête': { x: 450, y: 258, largeur: 540, hauteur: 44 },
      'le bord gauche': {
        x: 436,
        y: 262,
        largeur: 22,
        hauteur: 432,
        permis: 0.04,
        raison: 'derrière la feuille passe la fenêtre à deux modes ; la planche y montre Jouer, qui n’existe plus',
      },
      'le morceau entier': { x: 458, y: 307, largeur: 524, hauteur: 66 },
      'la boucle': { x: 458, y: 379, largeur: 524, hauteur: 66 },
      'les pistes, une par fichier': {
        x: 458,
        y: 451,
        largeur: 524,
        hauteur: 66,
        permis: 0.02,
        raison: 'les retours Écho et Réverbe sonnent : sept fichiers (le moteur les écrit), la planche en dit cinq',
      },
      'le filet et « Fichier »': { x: 458, y: 522, largeur: 72, hauteur: 58 },
      'le format': { x: 532, y: 546, largeur: 200, hauteur: 34 },
      'la fréquence': { x: 734, y: 546, largeur: 248, hauteur: 34 },
      'le dossier': { x: 458, y: 585, largeur: 524, hauteur: 36 },
      'les boutons': { x: 458, y: 640, largeur: 524, hauteur: 48 },
    },
  },
];
