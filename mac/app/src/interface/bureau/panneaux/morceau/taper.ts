// TAP : le tempo qu'on tape. Trois frappes au moins ; une pause en recommence une série.

/** Entre deux frappes, en millisecondes : au-delà, c'est une autre série. Un temps à 40 en fait 1 500. */
export const PAUSE = 2000;
const AU_MOINS = 3;

export interface Serie {
  /** L'heure de chaque frappe, en millisecondes. */
  readonly frappes: readonly number[];
  /** Le geste de toute la série : un seul « défaire ». */
  readonly numero: number;
}
/** Une frappe de plus. « neuf » : le numéro d'une série qui commence. */
export function frapper(s: Serie | null, t: number, neuf: () => number): Serie {
  const derniere = s?.frappes.at(-1);
  if (s === null || derniere === undefined || t - derniere > PAUSE) return { frappes: [t], numero: neuf() };
  return { ...s, frappes: [...s.frappes, t] };
}
/** Le tempo que dit cette série, en battements par minute entiers ; null : trop peu de frappes. */
export function tempoDe({ frappes }: Serie, min: number, max: number): number | null {
  const [de, a] = [frappes[0], frappes.at(-1)];
  if (de === undefined || a === undefined || frappes.length < AU_MOINS || a <= de) return null;
  return Math.min(Math.max(Math.round((60_000 * (frappes.length - 1)) / (a - de)), min), max);
}
