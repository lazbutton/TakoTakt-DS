// Les places d'un panneau de droite, les mêmes dans tous : le dessin en haut, d'un bord à l'autre, puis ce qu'il a à régler.
// En unités, dans sa boîte (256 de large).
import { DALLE } from './dessin';
import { COLONNES } from './groupe';
import { LARGEUR } from './ligne';

export const MARGE = 4;
export const LARGE = COLONNES * LARGEUR;
/** Le dessin : son haut, ses unités par point de dalle. */
export const DESSIN = 6;
export const ZOOM = LARGE / DALLE.l;
/** Ce qui vient sous lui. */
export const SOUS = 136;
