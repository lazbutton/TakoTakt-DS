// Varier et Croiser, vus de l'écran : ce qu'il demande aux modèles (modele/varier.ts, modele/croiser.ts). La
// sonothèque passe par là ; un essai y met les siens pour compter les appels.
import { croiser, uneVariation, varier, type Coins, type FichierSon, type Garde } from '../../../modele';

export interface Melangeurs {
  /**
   * Huit sons semés par « graine », à « ecart » (0 à 1) de « depart ». La même graine redonne les mêmes.
   * « garde » : la partie du son qu'on ne touche pas. Quelques dixièmes de seconde.
   */
  varier(depart: FichierSon, graine: number, ecart: number, garde: Garde): readonly FichierSon[];
  /** La première des huit de cette graine, seule : « Vary », sur place. */
  uneVariation(depart: FichierSon, graine: number, ecart: number, garde: Garde): FichierSon;
  /**
   * Le mélange des quatre sons aux coins (haut gauche, haut droit, bas gauche, bas droit) au point (x, y), de 0 à 1.
   * Au coin, il rend exactement son son. Une quinzaine de millisecondes.
   */
  croiser(coins: Coins, x: number, y: number): FichierSon;
}

export const MELANGEURS: Melangeurs = {
  varier: (depart, graine, ecart, garde) => varier(depart, graine, { ampleur: ecart, garde }),
  uneVariation: (depart, graine, ecart, garde) => uneVariation(depart, graine, { ampleur: ecart, garde }),
  croiser,
};
