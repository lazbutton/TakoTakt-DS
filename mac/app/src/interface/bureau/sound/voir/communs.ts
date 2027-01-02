// Ce que les vues partagent : leur titre, l'étape dont elles parlent, et la place de l'enveloppe, qui viendra du moteur.
import type { Contexte } from '../../page';
import { BLANC, CLAIR, coupe, lib } from '../../traits';
import type { Etape } from '../etapes';
import type { Temps } from './loi';

/** La hauteur du titre, son air compris. */
export const TITRE = 13;
const Z = 1.35;
/** Le nom de la vue, à gauche ; ce qu'on y lit, à droite. */
export function titre({ E }: Contexte, l: number, nom: string, lu = '', n: number = BLANC): void {
  const w = lib(E, 0, 1, coupe(nom, l, Z), { n: CLAIR, z: Z });
  if (lu !== '' && l - w > 24) lib(E, l, 1, coupe(lu, l - w - 8, Z), { n, a: 'd', z: Z });
}

/** L'étage du moteur où s'entend cette étape : après les oscillateurs, les filtres, l'enveloppe, les effets. Un kit, une boucle,
 * un plug-in, un retour n'ont pas de voix à nous : on ne les entend qu'après leurs effets. */
export function etageDe(e: Etape): number {
  if (e === 'osc' || e === 'entree') return 1;
  if (e === 'filtre') return 2;
  if (e === 'env' || e === 'lfo') return 3;
  return 4;
}

/** Où en est une enveloppe de la dernière note. */
export interface OuEnEstElle {
  readonly temps: Temps;
  /** La part déjà faite de ce temps, et son niveau, de 0 à 1. */
  readonly part: number;
  readonly niveau: number;
}
/** Bouchon de S812, le message « enveloppes » (57304) : le moteur ne le dit pas encore, aucun point ne court. */
export const ouEnEstLEnveloppe: (tranche: number, laquelle: 0 | 1 | 2) => OuEnEstElle | null = () => null;
