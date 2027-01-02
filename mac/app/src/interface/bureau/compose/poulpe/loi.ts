// Ce que fait la pieuvre, sans écran ni horloge : où elle est, où elle regarde, comment elle bat et comment elle dort. Les
// mesures de la maquette (outils/maquette_compose/vivant.js, `pieuvre`), à l'unité de l'app. Essayée :
// essais/unitaires/compose-bras.test.ts.
import { PT } from '../../mouvement/lois';

/** Son cou, dans sa zone ; le rayon de sa tête ; où se posent ses mains. */
export const COU = { x: 20, y: 32 } as const;
export const RAYON = 14 * PT;
export const MAIN = 44.5;
/** De la taille du logo, où sa tête a un rayon de 11, à la sienne. */
const K = RAYON / 11;
/** Le milieu de ses yeux, au-dessus du cou. */
export const YEUX = 14.5 * K;

/** Le battement de la grosse caisse, de 1 à 0, à cet âge en secondes. */
export const coupDe = (age: number): number => (age < 0 ? 0 : Math.exp(-age / 0.2));
/** Ce qu'elle se tasse et s'élargit : « coup », la grosse caisse ; « dort », de 0 à 1 ; « souffle », de −1 à 1. */
export const pose = (
  coup: number,
  dort: number,
  souffle: number,
): { readonly y: number; readonly ex: number; readonly ey: number } => ({
  y: 1.7 * PT * coup,
  ex: 1 + 0.035 * coup + 0.15 * dort,
  ey: 1 - 0.05 * coup - (0.22 - 0.04 * souffle) * dort + 0.012 * souffle * (1 - dort),
});
/** Où vont ses yeux pour regarder ce point, compté de leur milieu, dans les unités du logo. */
export function regardVers(dx: number, dy: number): { readonly du: number; readonly dv: number } {
  const loin = Math.min(1, Math.hypot(dx, dy) / (90 * PT));
  const a = Math.atan2(dy, dx);
  return { du: Math.cos(a) * 2.2 * loin, dv: -Math.sin(a) * 1.5 * loin };
}
/** Elle cligne, un instant toutes les quatre secondes et demie. */
export const cligne = (n: number): boolean => n % 4.6 < 0.11;
