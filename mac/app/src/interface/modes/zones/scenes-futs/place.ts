// Où va chaque chose dans les scènes par fût (lesScenes() d'outils/maquettes_batterie/suite.js), d'après la taille de la
// zone. Des nombres seulement, depuis l'intérieur des marges.
export const MARGE = 16;
/** Entre deux cases, entre deux rangées. */
export const ECART = 6;
export const ENTRE = 7;
export const TETE = 36;

export interface Place {
  readonly colonne: number;
  readonly rangee: number;
  /** Le haut des têtes de colonne, celui des rangées. */
  readonly tetes: number;
  readonly rangees: number;
  /** Où commencent l'énergie et les scènes, et leur largeur. */
  readonly energie: readonly [x: number, largeur: number];
  readonly scenes: readonly [x: number, largeur: number];
  /** Une colonne trop étroite pour la pastille du fût à côté de son nom. */
  readonly etroite: boolean;
}

export function placer(zone: { readonly largeur: number; readonly hauteur: number }, grande: boolean): Place {
  const [l, h] = [zone.largeur - 2 * MARGE, zone.hauteur - 2 * MARGE];
  const scenes = grande ? 320 : 214;
  // Dans la plus petite fenêtre, l'énergie cède un peu de sa course aux cases.
  const energie = grande ? 260 : l < 900 ? 108 : 132;
  const colonne = Math.floor((l - scenes - energie - 32 - 7 * ECART) / 8);
  const tetes = TETE + (grande ? 14 : 10);
  const rangees = tetes + 36;
  const rangee = Math.floor((h - rangees - 7 * ENTRE) / 8);
  const x = 8 * (colonne + ECART) + 10;
  return {
    colonne,
    rangee,
    tetes,
    rangees,
    energie: [x, energie],
    scenes: [l - scenes, scenes],
    etroite: colonne < 66,
  };
}
