// La chaîne d'une tranche telle que le mixage la montre : les effets posés dans leurs emplacements, la place
// d'un nouveau, le voisin qu'un effet échange en montant ou en descendant, et la bibliothèque par familles.
// Des fonctions pures : essais/unitaires/mixage-chaine.test.ts.
import { MODULES, NOMBRES } from '../../../../../gen/registre';
import type { Bus, Effet, Projet } from '../../../../../modele';

export interface Posee {
  /** Son emplacement, de 0 à 7. */
  rang: number;
  effet: Effet;
}

/** La tranche du projet : une piste (0 à 4, puis 8 à 10), un retour (5 et 6), le général (7). */
export function busDe(p: Projet, tranche: number): Bus | undefined {
  if (tranche < NOMBRES.pistes_ds || tranche > 7) return p.pistes[tranche];
  return tranche < 7 ? p.retours[tranche - NOMBRES.pistes_ds] : p.general;
}

export const posees = (effets: readonly (Effet | null)[]): Posee[] =>
  effets.flatMap((effet, rang) => (effet === null ? [] : [{ rang, effet }]));

/** Le premier effet de cette sorte, et sa place : ce que les cellules d'un retour règlent. */
export const premier = (effets: readonly (Effet | null)[], sorte: string): Posee | undefined =>
  posees(effets).find((x) => x.effet.sorte === sorte);

/** Où poser un effet de plus : après le dernier, sinon dans le premier trou ; null : tout est pris. */
export function placeLibre(effets: readonly (Effet | null)[]): number | null {
  const dernier = effets.findLastIndex((e) => e !== null);
  const apres = effets.findIndex((e, i) => e === null && i > dernier);
  const i = apres >= 0 ? apres : effets.indexOf(null);
  return i < 0 ? null : i;
}

/** L'emplacement de l'effet posé juste avant (−1) ou après (1) celui-ci, ou null. */
export function voisin(effets: readonly (Effet | null)[], rang: number, sens: -1 | 1): number | null {
  const rangs = posees(effets).map((x) => x.rang);
  const i = rangs.indexOf(rang);
  return i < 0 ? null : (rangs[i + sens] ?? null);
}

export const nomDEffet = (sorte: string): string => MODULES.find((m) => m.module === sorte)?.nom ?? sorte;

/** Sur un retour (tranches 5 et 6), un écho ou une réverbe posé à la main est tout entier mouillé, comme ceux d'un
 * morceau neuf (modele/departs.ts) : le son direct est déjà dans la piste qui l'envoie. */
export const mouille = (tranche: number, sorte: string): Record<string, number> =>
  (tranche === 5 || tranche === 6) && (sorte === 'echo' || sorte === 'reverbe') ? { [`${sorte}.melange`]: 100 } : {};

const FAMILLES = ['Dynamics', 'Color', 'Motion', 'Space'];

export interface Bibliotheque {
  sortes: readonly string[];
  noms: readonly string[];
  /** Les rangs où commence une famille. */
  traits: readonly number[];
}

/** Les effets du registre, famille par famille. */
export function bibliotheque(): Bibliotheque {
  const par = new Map<string, { sorte: string; nom: string }[]>();
  for (const m of MODULES) {
    if (m.famille === null) continue;
    par.set(m.famille, [...(par.get(m.famille) ?? []), { sorte: m.module, nom: m.nom }]);
  }
  // Une famille que cette liste ne nomme pas vient à la fin : aucun effet ne disparaît.
  const ordre = [...FAMILLES, ...[...par.keys()].filter((f) => !FAMILLES.includes(f))];
  const sortes: string[] = [];
  const noms: string[] = [];
  const traits: number[] = [];
  for (const famille of ordre) {
    const effets = par.get(famille);
    if (effets === undefined) continue;
    if (sortes.length > 0) traits.push(sortes.length);
    sortes.push(...effets.map((e) => e.sorte));
    noms.push(...effets.map((e) => e.nom));
  }
  return { sortes, noms, traits };
}
