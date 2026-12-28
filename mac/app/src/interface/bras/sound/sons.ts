// La liste des sons sur un téléphone debout : une famille, une page de douze noms, sur trois colonnes. Douze, comme les
// étoiles que montre le ciel au-dessus : ce qu'on lit et ce qu'on voit sont les mêmes. Des fonctions pures ; prendre un son
// est à la page, par le « son d'avant » de l'établi, qui passe en sourdine.
import { PAR_PAGE } from '../../etabli/sections/sound/ciel';

export { PAR_PAGE };
export const COLONNES = 3;
export const LIGNES = PAR_PAGE / COLONNES;

export const pagesDe = (combien: number): number => Math.max(Math.ceil(combien / PAR_PAGE), 1);
export const pageDuRang = (rang: number): number => Math.floor(Math.max(rang, 0) / PAR_PAGE);
/** Les noms de cette page, avec leur rang dans la famille. */
export const laPage = <X>(l: readonly X[], page: number): readonly { readonly rang: number; readonly x: X }[] =>
  l.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE).map((x, i) => ({ rang: page * PAR_PAGE + i, x }));
/** Le nom sous ce point de la liste, « x » et « y » de 0 à 1 ; on lit une colonne avant la suivante. null : il n'y en a pas. */
export function nomSous(combien: number, page: number, x: number, y: number): number | null {
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
  const rang = page * PAR_PAGE + Math.floor(x * COLONNES) * LIGNES + Math.floor(y * LIGNES);
  return rang < combien ? rang : null;
}
/** Où s'écrit ce nom : sa colonne et sa ligne. */
export const placeDuNom = (rang: number): readonly [colonne: number, ligne: number] => [
  Math.floor((rang % PAR_PAGE) / LIGNES),
  (rang % PAR_PAGE) % LIGNES,
];
