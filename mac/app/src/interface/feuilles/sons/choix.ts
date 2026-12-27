// Ce que montre la feuille des sons : les rayons de la colonne de gauche et leurs comptes, la liste d'un rayon,
// la marche des flèches dans la grille. Des fonctions pures, que la feuille en grand (S81) peut importer : les
// filtres eux-mêmes sont ceux de la Sonothèque (ecrans/sonotheque/catalogue.ts).
import type { Caractere, Famille } from '../../../modele';
import { convient, filtrer, ORIGINES, type Entree } from '../../ecrans/sonotheque/catalogue';

/** Ce qu'on choisit à gauche : toutes les familles, l'une d'elles, ou les miens. */
export type Rayon = 'tous' | 'miens' | Famille;

export interface Vue {
  readonly rayon: Rayon;
  /** Un son doit les avoir tous. */
  readonly caracteres: readonly Caractere[];
  /** Chaque mot doit s'y trouver. */
  readonly recherche: string;
  /** La batterie ne prend que des kits ; les autres pistes, tout le reste. */
  readonly kits: boolean;
}

/** Les sons à montrer, rangés par nom : une ligne par son, sa version poussée avec lui. */
export function listeDe(entrees: readonly Entree[], v: Vue): Entree[] {
  return filtrer(entrees, {
    famille: v.rayon === 'tous' || v.rayon === 'miens' ? null : v.rayon,
    origines: v.rayon === 'miens' ? ['miens'] : ORIGINES,
    caracteres: v.caracteres,
    recherche: v.recherche,
    kits: v.kits,
  });
}

export interface Comptes {
  readonly tous: number;
  readonly miens: number;
  readonly familles: Readonly<Record<string, number>>;
}

/**
 * Combien de sons il y a dans chaque rayon : les 265 de l'app et les miens, les versions poussées comprises (une
 * ligne de la liste en montre deux). Ils ne bougent ni avec la recherche ni avec les caractères.
 */
export function comptesDe(entrees: readonly Entree[]): Comptes {
  const familles: Record<string, number> = {};
  let tous = 0;
  let miens = 0;
  for (const e of entrees) {
    const n = e.pousse === null ? 1 : 2;
    tous += n;
    if (e.origine === 'miens') miens += n;
    familles[e.son.famille] = (familles[e.son.famille] ?? 0) + n;
  }
  return { tous, miens, familles };
}

/** Ce rayon va-t-il à cette piste ? Un kit ne va qu'à la batterie, un instrument qu'aux autres. */
export function rayonPermis(r: Rayon, kits: boolean): boolean {
  if (r === 'tous' || r === 'miens') return true;
  return (r === 'kits') === kits;
}

/** Le rayon où ouvrir la feuille : celui du son de la piste, sinon tous. */
export function rayonDuSon(son: Entree | null, kits: boolean): Rayon {
  if (son === null || !convient(son, kits)) return kits ? 'kits' : 'tous';
  return son.origine === 'miens' ? 'miens' : (son.son.famille as Famille);
}

/**
 * Où mènent les flèches : « de » est le rang qu'on tient (−1 : aucun), « pas » ce qu'elles avancent (±1, ou la
 * longueur d'une rangée). On ne fait pas le tour : au bout, on reste. Sans rien de tenu, elles prennent le
 * premier. null : la liste est vide.
 */
export function avancer(longueur: number, de: number, pas: number): number | null {
  if (longueur <= 0) return null;
  if (de < 0 || de >= longueur) return 0;
  return Math.min(Math.max(de + pas, 0), longueur - 1);
}
