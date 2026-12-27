// Ce qui se tourne et ce qui se pousse : comment une position physique devient une valeur sans jamais la faire sauter.
import type { Fader } from './types';

/** Deux crans de fader : à cet écart, le fader est sur la valeur. */
const PRES = 2 / 127;
/** D'où un fader jamais vu est sans doute parti du bas : une main vive en saute les premiers crans. */
const PRES_DU_BAS = 0.1;

export const FADER_NEUF: Fader = { place: null, cible: '', pose: null };

/** Un fader bouge. Il ne règle rien tant qu'il n'est pas passé sur la valeur qu'il doit mener ; ensuite il la tient,
 * jusqu'à ce qu'il mène autre chose (une autre banque, une autre piste) ou que la valeur change sans lui.
 * « place » et « valeur » vont de 0 à 1. pris : la valeur devient « place ». */
export function pousser(f: Fader, cible: string, place: number, valeur: number): { fader: Fader; pris: boolean } {
  const tenait = f.cible === cible && f.pose !== null && Math.abs(valeur - f.pose) <= PRES;
  const passe = f.place !== null && (f.place - valeur) * (place - valeur) <= 0;
  const duBas = f.place === null && valeur === 0 && place <= PRES_DU_BAS;
  const pris = tenait || passe || duBas || Math.abs(place - valeur) <= PRES;
  return { fader: { place, cible, pose: pris ? place : null }, pris };
}

/** Une molette tourne, d'une position (0 à 127) à une autre : la nouvelle valeur, de 0 à 1. Seul l'écart compte, à
 * l'échelle de ce qui reste : la valeur arrive au bout en même temps que la molette. Une molette au bout qui se répète
 * avance quand même. avant null : première nouvelle, on ne sait pas d'où elle vient. */
export function tourner(avant: number | null, apres: number, valeur: number): number {
  if (avant === null) return valeur;
  let v = valeur;
  if (apres > avant) v += ((1 - v) * (apres - avant)) / (127 - avant);
  else if (apres < avant) v -= (v * (avant - apres)) / avant;
  else if (apres === 127) v += 1 / 127;
  else if (apres === 0) v -= 1 / 127;
  return Math.min(Math.max(v, 0), 1);
}
