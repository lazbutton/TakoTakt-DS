// La hauteur du panneau des fûts, sous « En ce moment » : la course du fader d'énergie prend ce qui reste, les pads à
// rouler cèdent quand la fenêtre est basse.

export const ECART = 12;
/** La carte « En ce moment », la courte (zones/live/pieces/EnCeMoment.svelte). */
const MOMENT = 143;
/** Le panneau sans la course ni les pads : marges, tête, ce que dit le fader, « Roll », les écarts. */
const PANNEAU = 26 + 28 + 36 + 18 + 3 * ECART;
/** Entre les deux rangées de pads. */
export const ENTRE = 7;
/** La rangée des quatre molettes, et l'écart sous « Fill ». */
export const MOLETTES = 72 + 8;

export interface PlaceDuPanneau {
  /** La course du fader d'énergie. */
  readonly course: number;
  /** « Fill », au-dessus des molettes. */
  readonly fill: number;
  /** Un pad à rouler. */
  readonly pad: number;
}

export function placer(hauteur: number): PlaceDuPanneau {
  const reste = hauteur - MOMENT - ECART - PANNEAU - ENTRE;
  const pad = reste >= 420 ? 74 : reste >= 230 ? 50 : 40;
  const course = Math.min(Math.max(reste - 2 * pad, 84), 260);
  return { course, fill: course + 36 - MOLETTES, pad };
}
