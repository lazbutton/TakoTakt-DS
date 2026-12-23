// Les mesures de Jouer complet selon la place qu'a sa carte de gauche. À 1440 × 900 (1132 × 818), ce sont celles de la
// planche : treize colonnes de 62, les scènes sur 200, huit rangées de 38, des faders de 150. Plus petite, les rangées,
// les colonnes et les faders se resserrent ; plus grande, les colonnes et les scènes s'élargissent. Des fonctions pures.

/** Ce que la carte garde autour : 16 de chaque côté, 14 en haut, 12 en bas. */
const [COTES, HAUT_ET_BAS] = [32, 26];
/** Entre deux colonnes, avant les scènes, et de plus avant les fûts. */
export const ECART = 6;
export const AVANT_SCENES = 14;
export const AVANT_FUTS = 8;
const COLONNES = 13;
/**
 * Tout ce qui n'est ni les rangées ni les faders, le ressort au plus serré compris : le titre du déroulé (14 + 8), sa
 * bande (48 + 14), les têtes (38 + 6), le ressort (10), la ligne des banques (30 + 8), les boutons (22 + 5), la valeur
 * (5 + 14).
 */
const LE_RESTE = 222;

export interface Place {
  readonly colonne: number;
  readonly scenes: number;
  readonly rangee: number;
  readonly fader: number;
}

export function placer(largeur: number, hauteur: number): Place {
  const dedans = largeur - COTES;
  const scenes = Math.min(Math.max(Math.round((dedans * 200) / 1100), 168), 260);
  const colonne = Math.floor((dedans - AVANT_SCENES - scenes - AVANT_FUTS - (COLONNES - 1) * ECART) / COLONNES);
  const dispo = hauteur - HAUT_ET_BAS;
  const rangee = dispo < 730 ? 32 : 38;
  const reste = dispo - LE_RESTE - (8 * rangee + 7 * ECART);
  // À la hauteur de la planche le fader fait 150 et le ressort prend le reste ; au-delà, c'est lui qui s'allonge.
  const fader = Math.max(Math.min(reste, 150 + Math.max(dispo - 792, 0)), 80);
  return { colonne, scenes, rangee, fader };
}
