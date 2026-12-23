// La forme d'un son en barres autour du milieu (forme() des maquettes), pour les tuiles, la fiche et les pads de
// variation. Des fonctions pures.
import type { FichierSon } from '../../../modele';
import { dessinVariation } from '../../ecrans/sonotheque/variation';

/** Les barres d'une tuile et de la fiche : une colonne de l'index sur deux (il y en a quarante-quatre). */
export const BARRES = 22;
/** Les barres d'un pad de variation. */
export const BARRES_VARIATION = 11;

export function colonnes(forme: readonly number[], n: number = BARRES): number[] {
  const pas = Math.max(Math.floor(forme.length / n), 1);
  return Array.from({ length: n }, (_, k) => forme[k * pas] ?? 0);
}

export interface Barre {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  readonly r: number;
  /** Une colonne presque nulle se dessine pâle. */
  readonly pale: boolean;
}

/** Les rectangles d'une forme dans un cadre de « largeur » × « hauteur ». Les valeurs vont de 0 à 100. */
export function barresDe(valeurs: readonly number[], largeur: number, hauteur: number): Barre[] {
  const pas = largeur / Math.max(valeurs.length, 1);
  return valeurs.map((v, k) => {
    const h = Math.max(1.5, (v / 100) * hauteur);
    return {
      x: k * pas + pas * 0.18,
      y: (hauteur - h) / 2,
      l: pas * 0.64,
      h,
      r: Math.min(pas * 0.32, 1.6),
      pale: v <= 2,
    };
  });
}

/**
 * Les barres d'une variation, de 0 à 100 : sa courbe de l'écran Sonothèque (ecrans/sonotheque/variation.ts, qui
 * grossit ce qui l'écarte du son de départ), prise en « n » points également espacés. On relit le chemin SVG qu'elle
 * rend : ses ordonnées vont de 12 à 46 autour de 29 (essais/unitaires/grille-sons.test.ts le vérifie).
 */
export function barresDeVariation(son: FichierSon, depart: FichierSon, n: number = BARRES_VARIATION): number[] {
  const y = [...dessinVariation(son, depart).matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
  if (y.length === 0) return Array.from({ length: n }, () => 0);
  const large = y.length / n;
  return Array.from({ length: n }, (_, k) => {
    const v = y[Math.floor((k + 0.5) * large)] ?? 29;
    return Math.round((Math.abs(v - 29) / 17) * 100);
  });
}
