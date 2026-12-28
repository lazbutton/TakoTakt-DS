// Un kit sur l'établi, sans écran (S425) : quel verre est sous le doigt, de combien tourne une des huit molettes d'un
// fût, quel fût vient d'un autre kit. Des fonctions pures ; les gestes sont dans gestes.ts.
import { NOMBRES } from '../../../../../../gen/registre';
import { ecartPourLaPlace, placeDesHuit, type RangDesHuit, type Reglages } from '../../../../../../modele';

/** Les huit verres de « verres.js » : l'aplomb du premier, ce qui les sépare, du bord du plus haut à la tablette. */
const VERRES = { x: 11, pas: 15, haut: 22, bas: 56 } as const;
/** Le verre sous ce point de la dalle (128 × 64) ; null : ce n'est pas la tablette. */
export function verreSous(x: number, y: number): number | null {
  if (y < VERRES.haut || y > VERRES.bas) return null;
  const f = Math.round((x - VERRES.x) / VERRES.pas);
  return Math.min(Math.max(f, 0), NOMBRES.futs - 1);
}

/** TUNE se compte en demi-tons (il en a 48), les sept autres en centièmes : un cran bouge ce que l'écran écrit d'un. */
const crans = (rang: RangDesHuit): number => (rang === 0 ? 48 : 100);
/** Ce qu'il faut écrire à cette molette (`HUIT_DU_FUT[rang]`) une fois tournée de « n » crans. */
export function huitTournee(r: Reglages, rang: RangDesHuit, n: number): number {
  const c = crans(rang);
  // Ce qu'elle montre, à son cran près : sans cela un arrondi en rendrait un sur deux muet.
  const place = Math.round(placeDesHuit(r, rang) * c) + n;
  return ecartPourLaPlace(r, rang, place / c);
}

/** D'un kit à l'autre, sans tourner en rond ; d'un son qui ne vient d'aucun (−1), le premier ou le dernier. */
export function kitTourne(ici: number, n: number, combien: number): number {
  if (ici < 0) return n > 0 ? 0 : combien - 1;
  return Math.min(Math.max(ici + n, 0), combien - 1);
}
