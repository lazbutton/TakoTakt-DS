// Ce que deviennent les pas d'un motif quand on en déplace, étire, copie ou efface. Des fonctions pures : les
// pas d'avant, ceux d'après. « versCela » en fait l'opération du modèle.
import { borner, reglage, type IdReglage } from '../../../gen/registre';
import { PAS_VIDE, type Operation, type Pas } from '../../../modele';
import { estActif, estOccupe, valeurDuPas } from './partition';
import { PAS_A_L_ECRAN } from '../../etendue';

export type Motif = readonly Pas[];

/** Ces nombres, chacun une fois, du plus petit au plus grand. */
export const ranger = (l: readonly number[]): number[] => [...new Set(l)].sort((a, b) => a - b);

/** Ce pas, avec ces réglages. */
export const avec = (p: Pas, v: Readonly<Partial<Record<IdReglage, number>>>): Pas => ({
  ...p,
  reglages: { ...p.reglages, ...v },
});

/** Les choisis avancent de « dk » pas ; le motif tourne. Ils prennent la place de ceux qu'ils couvrent, et
 * laissent la leur vide, sauf s'ils se recopient. « hauteur » dit ce que devient chacun, à sa place d'arrivée. */
export function deplacer(
  avant: Motif,
  longueur: number,
  choisis: readonly number[],
  dk: number,
  { copie = false, hauteur = (p: Pas): Pas => p }: { copie?: boolean; hauteur?: (p: Pas, rang: number) => Pas } = {},
): Motif {
  const pleins = choisis.filter((i) => estOccupe(avant[i] ?? PAS_VIDE));
  const apres = [...avant];
  if (!copie) for (const i of pleins) apres[i] = PAS_VIDE;
  for (const i of pleins) {
    const p = avant[i] ?? PAS_VIDE;
    apres[(((i + dk) % longueur) + longueur) % longueur] = estActif(p) ? hauteur(p, i) : p;
  }
  return apres;
}

/** Les choisis qui jouent durent « dp » pas de plus. */
export function etirer(avant: Motif, choisis: readonly number[], dp: number): Motif {
  const r = reglage('pas.duree');
  return avant.map((p, i) =>
    dp !== 0 && choisis.includes(i) && estActif(p)
      ? avec(p, { 'pas.duree': borner(r, valeurDuPas(p, 'pas.duree') + dp) })
      : p,
  );
}

export const effacer = (avant: Motif, choisis: readonly number[]): Motif =>
  avant.map((p, i) => (choisis.includes(i) && p !== PAS_VIDE ? PAS_VIDE : p));

/** Des pas copiés : chacun à sa distance du premier. */
export interface Presse {
  readonly tranche: number;
  readonly pas: readonly { readonly ecart: number; readonly pas: Pas }[];
}

/** « places » : où sont les choisis, en pas depuis le début du morceau. */
export function copier(tranche: number, places: readonly { k: number; pas: Pas }[]): Presse | null {
  const pleins = places.filter((x) => estOccupe(x.pas));
  const premier = Math.min(...places.map((x) => x.k));
  return pleins.length === 0 ? null : { tranche, pas: pleins.map(({ k, pas }) => ({ ecart: k - premier, pas })) };
}

/** Colle au pas « ou ». Ce qui dépasserait la fin du motif n'y est pas. */
export function coller(avant: Motif, longueur: number, ou: number, presse: Presse): Motif {
  const apres = [...avant];
  for (const { ecart, pas } of presse.pas) if (ou + ecart < longueur) apres[ou + ecart] = pas;
  return apres;
}

/** Le motif deux fois de suite ; rien, s'il n'y a pas la place. */
export function doubler(avant: Motif, longueur: number): Motif | null {
  if (2 * longueur > PAS_A_L_ECRAN) return null;
  return avant.map((p, i) => (i >= longueur && i < 2 * longueur ? (avant[i - longueur] ?? p) : p));
}

/** L'opération qui mène des pas d'avant à ceux d'après ; null : rien ne change. */
export function versCela(tranche: number, avant: Motif, apres: Motif): Operation | null {
  const operations: { op: 'poser_pas'; tranche: number; rang: number; pas: Pas[] }[] = [];
  let suite: Pas[] | null = null;
  apres.forEach((p, rang) => {
    if (p === avant[rang]) suite = null;
    else if (suite !== null) suite.push(p);
    else operations.push({ op: 'poser_pas', tranche, rang, pas: (suite = [p]) });
  });
  const [une] = operations;
  if (une === undefined) return null;
  return operations.length === 1 ? une : { op: 'ensemble', nom: 'pas', operations };
}
