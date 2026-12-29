// Le mot du bas : DONE referme la feuille, BACK revient à sa première vue. Sur toute la largeur.
import { rangeeDActes, type Acte } from '../../feuilles/type/types';
import type { Contexte } from '../../page';
import { morceau } from '../etat.svelte';
import { SONG as T } from '../../../textes/bras-song';

export const fermeture = (X: Contexte, y: number, h: number, mot: string, faire: () => void): void =>
  rangeeDActes(X, y, h, [{ mot, faire }], null);
/** BACK, et d'autres mots à sa droite. */
export const retour = (
  X: Contexte,
  y: number,
  h: number,
  autres: readonly Acte[] = [],
  vers: () => void = () => morceau.aller('morceau'),
): void => rangeeDActes(X, y, h, [{ mot: T.retour, faire: vers }, ...autres], null);
