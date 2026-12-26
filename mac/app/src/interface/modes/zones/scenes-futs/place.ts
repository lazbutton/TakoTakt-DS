// Comment les scènes des fûts remplissent leur zone : huit fûts, l'énergie, la scène, huit rangées sous une tête. Les
// mesures des planches (batterie/DrumsLive) ; dans une petite fenêtre, les cases cèdent d'abord.

export const MARGE = 16;
/** Entre deux cases, entre deux rangées. */
export const ECART = 6;
export const ENTRE = 7;
/** Entre les cases, l'énergie et les scènes. */
export const COLONNES = 16;
/** La tête de la zone, celle des colonnes, et ce qui les sépare. */
export const TETE = 36;
export const NOMS = 30;
const SOUS_LA_TETE = 10;
const SOUS_LES_NOMS = 6;

export interface PlaceDesScenes {
  readonly colonne: number;
  readonly rangee: number;
  readonly energie: number;
  readonly scenes: number;
}

export function placer(zone: { readonly largeur: number; readonly hauteur: number }): PlaceDesScenes {
  const [dedans, haut] = [zone.largeur - 2 * MARGE, zone.hauteur - 2 * MARGE];
  const [scenes, energie] = dedans >= 2000 ? [320, 260] : dedans >= 960 ? [214, 132] : [204, 96];
  return {
    scenes,
    energie,
    colonne: Math.floor((dedans - scenes - energie - 2 * COLONNES - 7 * ECART) / 8),
    rangee: Math.floor((haut - TETE - SOUS_LA_TETE - NOMS - SOUS_LES_NOMS - 7 * ENTRE) / 8),
  };
}
