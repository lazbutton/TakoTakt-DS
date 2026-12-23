// Les mesures de Jouer selon la place qu'a sa carte de gauche. À 1440 × 900 (1132 × 818), ce sont celles des maquettes :
// des colonnes de 100, les scènes sur 228, des rangées de 40, des faders de 168. Plus petite, tout se resserre ; plus
// grande, les colonnes s'élargissent et les faders s'allongent. Des fonctions pures.

/** Ce que la carte garde autour : 16 de chaque côté, 18 en haut, 14 en bas. */
const [COTES, HAUT_ET_BAS] = [32, 32];
/** Entre deux colonnes, et avant les scènes. */
const [ECART, AVANT_SCENES] = [8, 16];
/** Tout ce qui n'est ni les rangées ni les faders, le ressort au plus serré compris : les têtes et leur marge (56), le
 * ressort (14), la ligne des banques et sa marge (40), les boutons (28), la valeur (16), les écarts (16 et 4). */
const LE_RESTE = 174;

export interface Place {
  readonly colonne: number;
  readonly scenes: number;
  readonly rangee: number;
  readonly fader: number;
}

export function placer(largeur: number, hauteur: number, colonnes = 8): Place {
  const dedans = largeur - COTES;
  const scenes = Math.min(Math.max(Math.round((dedans * 228) / 1100), 184), 300);
  const colonne = Math.floor((dedans - AVANT_SCENES - scenes - (colonnes - 1) * ECART) / colonnes);
  const dispo = hauteur - HAUT_ET_BAS;
  const rangee = dispo < 730 ? 36 : 40;
  const reste = dispo - LE_RESTE - (8 * rangee + 7 * ECART);
  // À la hauteur des maquettes le fader fait 168 et le ressort prend le reste ; au-delà, c'est lui qui s'allonge.
  const fader = Math.max(Math.min(reste, 168 + Math.max(dispo - 786, 0)), 96);
  return { colonne, scenes, rangee, fader };
}
