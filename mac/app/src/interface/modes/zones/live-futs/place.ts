// La hauteur du panneau du live des fûts (panneauDuLive() d'outils/maquettes_batterie/suite.js) : sous « Now », ce que
// prennent les pads à rouler, et ce qui reste au fader de l'énergie. Des nombres seulement.
/** Entre deux cartes. */
export const ECART = 12;
/** La carte courte « Now » (live/pieces/EnCeMoment.svelte), mesurée à l'écran. */
const NOW = 143;
/** Les marges de la carte, sa rangée du haut, le titre des roulements, et les écarts entre eux. */
const AUTOUR = 26 + 28 + 18 + 3 * 12;
/** Le nom et la valeur sous le fader. */
export const SOUS_LE_FADER = 32;

export interface Place {
  /** La course du fader, dessin compris ; ce qu'a Fill au-dessus des quatre molettes. */
  readonly fader: number;
  readonly fill: number;
  readonly pad: number;
  readonly molette: number;
}

export function placer(hauteur: number, grande: boolean): Place {
  const dedans = hauteur - NOW - ECART;
  const basse = dedans < 400;
  const pad = grande ? 74 : basse ? 42 : 50;
  const molette = basse ? 38 : 44;
  const fader = Math.min(Math.max(dedans - AUTOUR - (2 * pad + 7) - SOUS_LE_FADER, 84), 280);
  // Les molettes : leur rond, leur nom, leur valeur.
  return { fader, fill: fader + SOUS_LE_FADER - (molette + 32) - 10, pad, molette };
}
