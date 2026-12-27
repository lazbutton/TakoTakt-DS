// Comment la matrice remplit sa zone : huit places, huit rangées, la colonne des scènes et « Garder ici ». Tout vient
// de modes.taille ; rien ne se mesure à l'écran. Il n'y a pas de planche : les proportions sont celles de Jouer (les
// scènes à 228 sur 1 100), et le reste va aux cases.

/** La marge de la carte, l'écart entre deux cases, entre les cases et les scènes (matrice de Jouer). */
export const MARGE = 16;
const ECART = 8;
/** Entre les huit places et la colonne des scènes. */
export const ENTRE = 16;
/** La tête des colonnes et l'espace sous elle, comme dans la matrice. */
export const TETE = 56;
/** La largeur du bouton « Garder ici ». */
export const GARDER = 28;
/** Sous cette largeur, une tête met son voyant au-dessus du nom et ne dit plus le son. */
const ETROITE = 72;

export interface Place {
  colonne: number;
  rangee: number;
  scenes: number;
  /** La largeur des huit places, écarts compris : libre ou prise, une place garde la sienne. */
  places: number;
  etroite: boolean;
}

export function placer(zone: { largeur: number; hauteur: number }): Place {
  const dedans = zone.largeur - 2 * MARGE;
  // Sous 204, « Couplet », « ensuite » et la durée ne tiennent plus ; au-delà de 300, c'est du vide.
  const scenes = Math.min(Math.max(Math.round((dedans * 228) / 1100), 204), 300);
  const colonne = Math.floor((dedans - ENTRE - scenes - ECART - GARDER - 7 * ECART) / 8);
  const rangee = Math.min(Math.floor((zone.hauteur - 2 * MARGE - TETE - 7 * ECART) / 8), 80);
  return { colonne, rangee, scenes, places: 8 * colonne + 7 * ECART, etroite: colonne < ETROITE };
}
