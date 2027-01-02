// Un groupe de réglages, montré d'un bloc : jusqu'à huit, et le dessin de celui qu'on tient. COMPO montre les huit
// molettes d'un son ; SOUND montrera une étape de la chaîne, MIX une tranche. Chacun n'a que son groupe à écrire : la
// ligne, le dessin et la souris sont les mêmes partout (LISEZMOI.md).
//
// Un réglage est la « Montre » de l'iPhone (../../../bras/sound/montre.ts) : une photo du projet, son mot, sa place de 0 à
// 1, ce qu'on lit, son dessin, et l'opération qu'il écrit. « montrer(p, adresse) » en fait une de tout réglage du registre.
import type { Dessin, Montre } from '../../../bras/sound/montre';
import { reglage } from '../../../../gen/registre';
import { valeurDe, type Operation, type Projet } from '../../../../modele';

export type { Dessin, Montre } from '../../../bras/sound/montre';
/** « unite » : ce qu'on lit n'est pas la valeur du registre, mais ceci (« st », TUNE d'un fût) ; '' : un nombre sans unité. */
export type Case = (Montre & { readonly unite?: string }) | null;

export interface Groupe {
  /** Ses réglages dans ce projet, dans l'ordre de leurs places ; null : une place vide. Relu à chaque image et à chaque
   * pas d'un geste : rien ne s'en garde. */
  readonly lire: (p: Projet) => readonly Case[];
  /** Ce que fait un double clic ; sans rien, la valeur de départ du registre. null : il y est déjà. « repere » : le bras tel
   * qu'on a pris son son, où SOUND le garde. */
  readonly remettre?: (p: Projet, m: Montre, repere?: Projet | null) => Operation | null;
  /** Ce qu'il faut au projet avant qu'un geste y écrive, du même « défaire » ; null : rien. */
  readonly avant?: (p: Projet) => Operation | null;
  /** À partir de ce rang, cinq par rang, serrés, au lieu de quatre. */
  readonly cinq?: number;
  /** Une fois écrit : à l'arrêt, faire entendre le fût qu'on règle. */
  readonly apres?: () => void;
}

/** Combien de réglages par rang, et de colonnes sur un dessin. */
export const COLONNES = 4;
/** Où va le réglage i : son rang, sa colonne, et la part de la largeur que lui laisse son rang. */
export function ouVa(
  i: number,
  cinq = Infinity,
): { readonly rang: number; readonly colonne: number; readonly part: number } {
  const debut = cinq * COLONNES;
  if (i < debut) return { rang: Math.floor(i / COLONNES), colonne: i % COLONNES, part: 1 };
  const serre = COLONNES + 1;
  const k = i - debut;
  return { rang: cinq + Math.floor(k / serre), colonne: k % serre, part: COLONNES / serre };
}
export const rangsDe = (combien: number, cinq?: number): number =>
  combien === 0 ? 0 : ouVa(combien - 1, cinq).rang + 1;

export const nomme = (g: Groupe, p: Projet, id: string | null): Montre | null =>
  id === null ? null : (g.lire(p).find((m) => m?.id === id) ?? null);

/** Le dessin du groupe : celui du réglage choisi, sa molette allumée ; tant qu'on n'en a pas choisi, celui du premier,
 * sans rien d'allumé. null : aucun réglage. */
export function dessinDuGroupe(cases: readonly Case[], choisi: string | null): Dessin | null {
  const la = cases.find((m) => m?.id === choisi);
  if (la) return la.dessin;
  const m = cases.find((c) => c !== null);
  return m ? { ...m.dessin, page: { ...m.dessin.page, molette: -1 } } : null;
}
/** Le réglage que ce dessin montre dans cette colonne, de 0 à 3 ; ce qui ne ferait rien ne se prend pas. null : aucun. */
export function sousLeDessin(cases: readonly Case[], choisi: string | null, colonne: number): Montre | null {
  const page = dessinDuGroupe(cases, choisi)?.page;
  const m = cases.find((c) => c?.dessin.page.cle === page?.cle && c?.dessin.page.molette === colonne) ?? null;
  return m === null || m.vain ? null : m;
}

/** L'opération d'un double clic ; null : elle ne changerait rien. */
export function remise(g: Groupe, p: Projet, m: Montre): Operation | null {
  if (g.remettre !== undefined) return g.remettre(p, m);
  const { adresse } = m;
  return valeurDe(p, adresse) === reglage(adresse.id).defaut ? null : { op: 'regler', adresse, valeur: null };
}
