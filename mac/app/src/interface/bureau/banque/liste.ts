// Ce que montre la banque, sans écran : quels sons, sur combien de colonnes, et lesquels se voient. Les sons eux-mêmes sont
// à la sonothèque (../../ecrans/sonotheque/).
import type { Caractere } from '../../../modele';
import { dansLOrdre, filtrer, ORIGINES, simplifier, type Entree } from '../../ecrans/sonotheque/catalogue';
import { DOSSIER_DES_PRISES } from '../../../pont/api';
import { nomSansVariation } from '../../ecrans/sonotheque/charger';

/** Ceux qui ont une étoile, les derniers pris, une famille de sons, tous, les miens, ou les fichiers à soi. */
export type Rayon =
  | { readonly quoi: 'favoris' }
  | { readonly quoi: 'recents' }
  | { readonly quoi: 'tous' }
  | { readonly quoi: 'miens' }
  | { readonly quoi: 'fichiers' }
  | { readonly quoi: 'famille'; readonly famille: string };

/** Les huit mots qu'on allume, dans leur ordre à l'écran. */
export const MOTS = ['sombre', 'brillant', 'doux', 'sale', 'bois', 'metal', 'large', 'souffle'] as const satisfies readonly Caractere[]; // prettier-ignore
/** Ce qui restreint la liste, en plus du rayon : les mots allumés (un son les a tous), les étoiles, les derniers pris. */
export interface Choisis {
  readonly caracteres?: readonly Caractere[];
  readonly favoris?: readonly string[];
  /** Le dernier pris d'abord. */
  readonly recents?: readonly string[];
}

/** Les sons de ce rayon ; dès qu'on tape, ceux qu'on cherche, partout : d'abord ceux dont le nom commence ainsi, puis
 * ceux dont le nom le contient, puis ce qu'on en dit (sa famille, son caractère). Les mots allumés comptent toujours. */
export function chercher(
  l: readonly Entree[],
  rayon: Rayon,
  recherche: string,
  { caracteres = [], favoris = [], recents = [] }: Choisis = {},
): readonly Entree[] {
  if (rayon.quoi === 'fichiers') return [];
  const mot = simplifier(recherche).trim();
  const trouves = filtrer(l, { famille: null, origines: ORIGINES, caracteres, recherche, kits: false });
  if (mot === '') {
    if (rayon.quoi === 'tous') return trouves;
    if (rayon.quoi === 'miens') return trouves.filter((e) => e.origine === 'miens');
    if (rayon.quoi === 'favoris') return trouves.filter((e) => favoris.includes(e.son.id));
    if (rayon.quoi === 'recents') return dansLOrdre(trouves, recents);
    const { famille } = rayon;
    return trouves.filter((e) => e.son.famille === famille);
  }
  const rang = (e: Entree): number => {
    const nom = simplifier(e.son.nom);
    return nom.startsWith(mot) ? 0 : nom.includes(mot) ? 1 : 2;
  };
  return trouves.toSorted((a, b) => rang(a) - rang(b));
}
/** Les deux mots qui disent ce son : « warm, driven ». */
export const sesMots = (e: Entree): readonly string[] =>
  e.son.description
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => s !== '')
    .slice(0, 2);

/** Le sous-dossier d'un fichier, dans celui qu'on a choisi : « Samples/Kicks/a.wav » est dans « Kicks ». */
export const dossierDe = (chemin: string): string => chemin.split('/').slice(1, -1).join('/');
/** Celui des prises d'abord, puis les siens par leur nom. */
export const dossiersDe = (l: readonly { readonly chemin: string }[]): readonly string[] =>
  [...new Set(l.map((x) => dossierDe(x.chemin)).filter((d) => d !== ''))].toSorted(
    (a, b) =>
      Number(b === DOSSIER_DES_PRISES) - Number(a === DOSSIER_DES_PRISES) ||
      a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }),
  );
/** Un nom de fichier se cherche sans ses traits ni ses points. */
const mots = (s: string): string => simplifier(s).replace(/[-_.]+/g, ' ').trim(); // prettier-ignore
/** Les fichiers de ce sous-dossier (null : tous) ; dès qu'on tape, partout, rangés comme les sons. */
export function chercherDesFichiers<T extends { readonly nom: string; readonly chemin: string }>(
  l: readonly T[],
  dossier: string | null,
  recherche: string,
): readonly T[] {
  const mot = mots(recherche);
  if (mot === '') return dossier === null ? l : l.filter((x) => dossierDe(x.chemin) === dossier);
  const rang = (x: T): number => {
    const nom = mots(x.nom);
    return nom.startsWith(mot) ? 0 : nom.includes(mot) ? 1 : mots(dossierDe(x.chemin)).includes(mot) ? 2 : 3;
  };
  return l
    .map((x) => ({ x, r: rang(x) }))
    .filter(({ r }) => r < 3)
    .toSorted((a, b) => a.r - b.r)
    .map(({ x }) => x);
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
  basse: number = BASSE,
): Rangement {
  const rangees = Math.ceil(combien / colonnes);
  const r = Math.min(Math.max(h / Math.max(rangees, 1), basse), HAUTE);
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
