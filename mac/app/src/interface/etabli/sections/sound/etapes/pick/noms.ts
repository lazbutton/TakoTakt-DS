// Combien de noms tiennent sans défiler, et combien de pages il en faut.

export interface PagesDeNoms {
  readonly parPage: number;
  readonly pages: number;
  /** La hauteur d'une ligne, au moins celle qu'on demande : elles se partagent la place. */
  readonly rang: number;
}
/** « ligne » : la hauteur d'une ligne, au moins. Quand tout ne tient pas, la dernière porte les numéros des pages. */
export function pagesDeNoms(combien: number, colonnes: number, hauteur: number, ligne: number): PagesDeNoms {
  const lignes = Math.max(Math.floor(hauteur / ligne), 2);
  const rang = Math.floor(Math.min(hauteur / lignes, ligne * 1.4));
  if (combien <= lignes * colonnes) return { parPage: lignes * colonnes, pages: 1, rang };
  const parPage = (lignes - 1) * colonnes;
  return { parPage, pages: Math.ceil(combien / parPage), rang };
}
