// Ce que montre la banque, sans écran : quels sons, sur combien de colonnes, et lesquels se voient. Les sons eux-mêmes sont
// à la sonothèque (../../ecrans/sonotheque/).
import { filtrer, ORIGINES, simplifier, type Entree } from '../../ecrans/sonotheque/catalogue';
import { nomSansVariation } from '../../ecrans/sonotheque/charger';

/** Une famille de sons, tous, ou les miens. */
export type Rayon =
  { readonly quoi: 'tous' } | { readonly quoi: 'miens' } | { readonly quoi: 'famille'; readonly famille: string };

/** Les sons de ce rayon ; dès qu'on tape, ceux qu'on cherche, partout : d'abord ceux dont le nom commence ainsi, puis
 * ceux dont le nom le contient, puis ce qu'on en dit (sa famille, son caractère). */
export function chercher(l: readonly Entree[], rayon: Rayon, recherche: string): readonly Entree[] {
  const mot = simplifier(recherche).trim();
  if (mot === '') {
    if (rayon.quoi === 'tous') return l;
    if (rayon.quoi === 'miens') return l.filter((e) => e.origine === 'miens');
    const { famille } = rayon;
    return l.filter((e) => e.son.famille === famille);
  }
  const rang = (e: Entree): number => {
    const nom = simplifier(e.son.nom);
    return nom.startsWith(mot) ? 0 : nom.includes(mot) ? 1 : 2;
  };
  return filtrer(l, { famille: null, origines: ORIGINES, caracteres: [], recherche, kits: false }).toSorted(
    (a, b) => rang(a) - rang(b),
  );
}

export interface Rangement {
  readonly colonnes: number;
  /** La hauteur d'une rangée, en unités ; combien s'en voient, et combien il y en a. */
  readonly r: number;
  readonly vues: number;
  readonly rangees: number;
}
/** Une colonne au moins large de tant ; une rangée entre ces deux hauteurs. */
const [COLONNE, BASSE, HAUTE] = [128, 22, 34] as const;
export function ranger(
  combien: number,
  l: number,
  h: number,
  colonnes = Math.max(3, Math.floor(l / COLONNE)),
): Rangement {
  const rangees = Math.ceil(combien / colonnes);
  const r = Math.min(Math.max(h / Math.max(rangees, 1), BASSE), HAUTE);
  return { colonnes, r, vues: Math.max(Math.min(Math.floor(h / r + 1e-6), rangees), 1), rangees };
}
/** Le premier rang qu'on voit, dans ses bornes. */
export const borner = (haut: number, x: Rangement): number =>
  Math.min(Math.max(Math.round(haut), 0), Math.max(x.rangees - x.vues, 0));
/** D'où voir ce son sans bouger plus qu'il ne faut. */
export function pourVoir(haut: number, rang: number, x: Rangement): number {
  const ici = Math.floor(rang / x.colonnes);
  return borner(ici < haut ? ici : ici >= haut + x.vues ? ici - x.vues + 1 : haut, x);
}
/** Ce qu'on tape après « avant » ; null : cette touche n'écrit rien. */
export function taper(avant: string, touche: string): string | null {
  if (touche === 'Backspace') return avant === '' ? null : avant.slice(0, -1);
  if ([...touche].length !== 1) return null;
  // L'espace seule est la lecture ; dans un nom, c'est une espace.
  if (touche === ' ') return avant === '' ? null : `${avant} `;
  return /[\p{L}\p{N}'&+-]/u.test(touche) && avant.length < 20 ? avant + touche : null;
}
export const nomDe = (e: Entree): string => nomSansVariation(e.son.nom);
