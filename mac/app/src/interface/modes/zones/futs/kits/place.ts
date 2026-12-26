// Où va chaque chose dans les kits en huit par huit (caseDesKits() d'outils/maquettes_batterie/ecrans.js).
import type { Taille } from '../../../taille';

export const TETE = 26;
export const ECART = 6;
/** Ce que prend une case autour de son onde : son nom dessous, ses marges. */
const [AUTOUR_L, AUTOUR_H] = [26, 27];

export interface PlaceDesKits {
  /** Une case. */
  readonly largeur: number;
  readonly hauteur: number;
  /** Son onde. */
  readonly onde: readonly [largeur: number, hauteur: number];
}

export function placerLesKits(t: Taille['futs']): PlaceDesKits {
  const { largeur: l, hauteur: h } = t.pieces.kits;
  const largeur = (l - t.padsDesFuts - 10 - 7 * ECART) / 8;
  const hauteur = (h - TETE - 4 - 7 * ECART) / 8;
  return { largeur, hauteur, onde: [largeur - AUTOUR_L, Math.max(12, hauteur - AUTOUR_H)] };
}
