// Ce que deviennent les pas d'une piste quand on y touche, sans écran : poser, retirer, allonger, mener, effacer une
// mesure, recopier. Des fonctions pures sur les pas à la suite (GrilleDePiste.pas) : ceux d'avant, ceux d'après.
// « versCela » (ecrans/pas/motifs.ts) en fait l'opération du modèle.
//
// Un pas qu'on ne touche pas reste le même objet : rien d'autre ne part au moteur, ni ne change dans le fichier.
import { borner, NOMBRES, reglage } from '../../../../../gen/registre';
import { PAS_VIDE, type Pas } from '../../../../../modele';
import { avec, type Motif } from '../../../../ecrans/pas/motifs';
import type { GrilleDePiste } from './grille';
import { PAS_A_L_ECRAN } from '../../../../etendue';

const a = (avant: Motif, rang: number, f: (p: Pas) => Pas): Motif => {
  const p = avant[rang];
  if (p === undefined) return avant;
  const q = f(p);
  return q === p ? avant : avant.map((x, i) => (i === rang ? q : x));
};

/** Pose une note ici. Un pas qui jouait déjà une autre note la prend, et garde sa force et sa durée ; un pas neuf part
 * des valeurs par défaut (fort, un pas), et garde ses verrous. */
export function poser(g: GrilleDePiste, avant: Motif, k: number, r: number, velocite?: number): Motif {
  return a(avant, g.rang(k, r), (p) => {
    if (g.actif(p)) return g.chante ? avec(p, g.hauteur(r)) : p;
    const force = velocite === undefined ? {} : { [g.ids.velocite]: velocite };
    return { ...p, reglages: { [g.ids.actif]: 1, ...force, ...g.hauteur(r) } };
  });
}

/** Retire la note de ce pas, avec tout ce qu'elle portait. */
export const retirer = (g: GrilleDePiste, avant: Motif, k: number, r: number): Motif =>
  a(avant, g.rang(k, r), (p) => (p === PAS_VIDE ? p : PAS_VIDE));

/** La note de ce pas dure tant de pas. */
export const durer = (g: GrilleDePiste, avant: Motif, k: number, duree: number): Motif =>
  a(avant, g.rang(k, 0), (p) => avec(p, { 'pas.duree': borner(reglage('pas.duree'), duree) }));

export const forcer = (g: GrilleDePiste, avant: Motif, k: number, r: number, velocite: number): Motif =>
  a(avant, g.rang(k, r), (p) => avec(p, { [g.ids.velocite]: borner(reglage(g.ids.velocite), Math.round(velocite)) }));

/** Mène la note du pas « de » au pas « vers », plus haut ou plus bas : elle emporte tout ce qu'elle porte, et prend la
 * place de celle qui y était. « r » : la rangée où elle va, quand on la prend au bord de la grille. */
export function mener(
  g: GrilleDePiste,
  avant: Motif,
  de: number,
  vers: number,
  { monte = 0, r = null }: { monte?: number; r?: number | null },
): Motif {
  const [i, j] = [g.rang(de, 0), g.rang(vers, 0)];
  const p = avant[i];
  if (p === undefined) return avant;
  const v = r === null ? g.menee(p, monte) : g.hauteur(r);
  const menee = Object.keys(v).length === 0 ? p : avec(p, v);
  if (i === j) return a(avant, i, () => menee);
  return avant.map((x, q) => (q === j ? menee : q === i ? PAS_VIDE : x));
}

/** Les rangs des pas d'une mesure : dans le motif, une fois chacun, et pour tous les fûts. */
export function rangsDeLaMesure(g: GrilleDePiste, m: number): Set<number> {
  const rangs = new Set<number>();
  const lignes = g.genre === 'batterie' ? NOMBRES.futs : 1;
  for (let r = 0; r < lignes; r++) {
    for (let c = 0; c < g.colonnes; c++) rangs.add(g.rang(m * g.colonnes + c, r));
  }
  return rangs;
}

export function effacerMesure(g: GrilleDePiste, avant: Motif, m: number): Motif {
  const rangs = rangsDeLaMesure(g, m);
  return avant.map((p, i) => (rangs.has(i) && p !== PAS_VIDE ? PAS_VIDE : p));
}

/** Ce que ferait « Doubler » : le motif entier recopié à sa suite, ou, quand il n'y a plus la place, la mesure
 * regardée dans la suivante. null : ni l'un ni l'autre. */
export type Doublage = { quoi: 'motif'; longueur: number } | { quoi: 'mesure'; vers: number } | null;

export function doublage(g: GrilleDePiste, m: number): Doublage {
  if (2 * g.longueur <= PAS_A_L_ECRAN) return { quoi: 'motif', longueur: 2 * g.longueur };
  return (m + 2) * g.colonnes <= g.longueur ? { quoi: 'mesure', vers: m + 1 } : null;
}

export function doubler(g: GrilleDePiste, avant: Motif, m: number): Motif {
  const d = doublage(g, m);
  if (d === null) return avant;
  // De combien de pas on recopie, et lesquels reçoivent.
  const [ecart, de, a] =
    d.quoi === 'motif'
      ? [g.longueur, g.longueur, 2 * g.longueur]
      : [g.colonnes, d.vers * g.colonnes, (d.vers + 1) * g.colonnes];
  return avant.map((p, i) => {
    const pas = i % PAS_A_L_ECRAN;
    // Un fût qui a sa longueur à lui ne double pas ; d'une mesure à l'autre, il ne reçoit que dans sa boucle.
    if (d.quoi === 'motif' ? !g.suitLeMotif(i) : !g.seJoue(i)) return p;
    return pas >= de && pas < a ? (avant[i - ecart] ?? p) : p;
  });
}

/** Les cases que traverse un trait entre deux cases : une souris rapide n'en saute aucune. La première n'y est pas. */
export function traverser(de: { r: number; c: number }, a: { r: number; c: number }): { r: number; c: number }[] {
  const n = Math.max(Math.abs(a.c - de.c), Math.abs(a.r - de.r));
  return Array.from({ length: n }, (_, i) => ({
    r: Math.round(de.r + ((a.r - de.r) * (i + 1)) / n),
    c: Math.round(de.c + ((a.c - de.c) * (i + 1)) / n),
  }));
}
