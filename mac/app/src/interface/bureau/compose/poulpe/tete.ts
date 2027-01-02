// Sa tête et ses yeux, tels qu'ils sont au Pupitre (../../../pupitre/ecrans/poulpe.js) : pris là, jamais redessinés. Ce
// fichier de JavaScript n'a pas de types, et le Pupitre ne se touche pas : on dit ici ceux des trois fonctions qu'on prend.
import type { Fine, Trait } from '../../../pupitre/ecrans/toile-hd.js';

/** Où elle est : (x, y) son cou, « r » le rayon de sa tête, « ex » et « ey » ce qu'elle s'élargit et se tasse. */
export interface Corps {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly ex: number;
  readonly ey: number;
}
interface Poulpe {
  /** Son contour, d'un côté du cou à l'autre ; « n » : sa finesse. */
  tete(C: Corps, n?: number): Trait;
  regard(T: Fine, C: Corps, humeur?: 'ouverts' | 'clos', o?: { du?: number; dv?: number; n?: number }): void;
}
const [poulpe] = Object.values(import.meta.glob<Poulpe>('../../../pupitre/ecrans/poulpe.js', { eager: true }));
if (poulpe === undefined) throw new Error('la pieuvre du Pupitre manque');
export const { tete, regard } = poulpe;
