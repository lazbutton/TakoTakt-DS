// Les gestes de la progression, sans écran : où tombe un accord qu'on glisse, ce que dure un accord dont on tire le
// bord, et la place d'un accord dans le morceau.
import { borner, reglage } from '../../../../../gen/registre';

/** Ce qu'il faut tirer pour un temps de plus, en pixels. */
export const PIXELS_PAR_TEMPS = 16;

/** Le rang où tombe l'accord « de » lâché à cette abscisse ; « milieux » : ceux de tous les accords, dans l'ordre. */
export const rangDuDepot = (milieux: readonly number[], de: number, x: number): number =>
  milieux.filter((m, i) => i !== de && m < x).length;

/** La durée, en temps, d'un accord dont on a tiré le bord de tant de pixels. */
export const dureeTiree = (duree: number, pixels: number): number =>
  borner(reglage('accord.duree'), Math.round(duree + pixels / PIXELS_PAR_TEMPS));

/** Les mesures que touche un accord, comptées de 1 : la première et la dernière. */
export function mesuresDe(durees: readonly number[], rang: number): { premiere: number; derniere: number } {
  const debut = durees.slice(0, rang).reduce((somme, d) => somme + d, 0);
  const fin = debut + (durees[rang] ?? 1);
  return { premiere: Math.floor(debut / 4) + 1, derniere: Math.ceil(fin / 4) };
}
