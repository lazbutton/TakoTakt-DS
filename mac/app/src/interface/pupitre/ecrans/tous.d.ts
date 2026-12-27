import type { Fine } from './toile-hd.js';

/** Une molette d'un dessin : un choix, ou un nombre entre deux bornes. Sans nom : elle ne fait rien. */
export interface Molette {
  readonly nom?: string;
  readonly de?: number;
  readonly a?: number;
  readonly choix?: readonly string[];
}
/** Ce qu'un dessin lit à chaque image. Chacun a les siens ; tous ont les valeurs de ses quatre molettes. */
export interface Etat {
  readonly v: readonly number[];
  /** La molette qu'on tourne, de 0 à 3 ; −1 : aucune. */
  readonly actif: number;
  readonly [cle: string]: unknown;
}
export interface Fiche {
  readonly titre: string;
  readonly figure: string;
  readonly molettes: readonly Molette[];
  /** De quoi le dessiner sans rien savoir. */
  readonly repos: Readonly<Record<string, unknown>> & { readonly v: readonly number[]; readonly t?: number };
  /** Au bout de combien de pas il recommence. */
  readonly boucle?: number;
  readonly calme?: Readonly<Record<string, unknown>>;
}
export interface Ecran {
  readonly FICHE: Fiche;
  dessiner(toile: Fine, etat: Etat, t: number): void;
  /** La pieuvre qui se montre quand on ne touche plus à rien ; « vie » : de 0 à 1. */
  cachette?(toile: Fine, etat: Etat, t: number, vie: number): void;
}
export const ECRANS: Readonly<Record<string, Ecran>>;
