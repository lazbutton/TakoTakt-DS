// Les kits en huit par huit, sans écran : une ligne par kit, une case par fût, et d'où vient ce qui joue. Des fonctions
// pures.
import { FUTS, NOMS_MODELES, reglage } from '../../../../../gen/registre';
import {
  prendreUnFut,
  sonDuFut,
  sonsDuFut,
  valeurParmi,
  type FichierSon,
  type Operation,
  type Projet,
  type Reglages,
  type SonDuFut,
} from '../../../../../modele';
import type { Entree } from '../../../../ecrans/sonotheque/catalogue';

/** Un fût d'un kit : ce qu'il pose, et comment il se nomme. */
export interface CaseDeKit extends SonDuFut {
  readonly reglages: Reglages;
}
export interface LigneDeKit {
  readonly entree: Entree;
  readonly nom: string;
  readonly mots: string;
  readonly mien: boolean;
  /** Huit, dans l'ordre des fûts. */
  readonly cases: readonly CaseDeKit[];
}

/** Les kits d'usine, dans l'ordre où les range la carte des sons. */
const D_USINE = sonsDuFut(0).flatMap((s) => (s.sorte === 'kit' ? [s.de] : []));

const nomDuModele = (f: number, r: Reglages): string =>
  NOMS_MODELES[FUTS[f]?.[0] ?? '']?.[valeurParmi(r, reglage('fut.modele'))] ?? '';

/** Les lignes : les huit d'usine, puis ceux qu'on a gardés. « lu » : le fichier d'un des miens. */
export function lignesDesKits(
  entrees: readonly Entree[],
  lu: (id: string) => FichierSon | null,
): readonly LigneDeKit[] {
  const kits = entrees.filter((e) => e.son.famille === 'kits');
  const usine = D_USINE.flatMap((nom): LigneDeKit[] => {
    const entree = kits.find((e) => e.origine !== 'miens' && e.son.nom === nom);
    if (entree === undefined) return [];
    const cases = FUTS.flatMap((_, f) => sonsDuFut(f).find((s) => s.sorte === 'kit' && s.de === nom) ?? []);
    return [{ entree, nom, mots: entree.son.description, mien: false, cases }];
  });
  const miens = kits.flatMap((entree): LigneDeKit[] => {
    const futs = entree.origine === 'miens' ? (lu(entree.son.id)?.futs ?? null) : null;
    if (futs === null) return [];
    const { nom, description } = entree.son;
    const cases = futs.map((r, f): CaseDeKit => ({ nom: nomDuModele(f, r), sorte: 'kit', de: nom, reglages: r }));
    return [{ entree, nom, mots: description, mien: true, cases }];
  });
  return [...usine, ...miens];
}

/** Le son de ce fût vient-il de ce kit ? */
export function vientDe(p: Projet, tranche: number, f: number, l: LigneDeKit): boolean {
  const piste = p.pistes[tranche];
  // Un kit gardé qu'on vient de charger : ses fûts ne disent rien d'eux, c'est la piste qui le dit.
  if (l.mien && piste?.futs[f]?.son === undefined) return piste?.son.origine === l.entree.son.id;
  const son = sonDuFut(p, tranche, f);
  return son.sorte === 'kit' && son.de === l.nom;
}

/** Ce fût prend celui de cette ligne, et lui seul ; null : elle n'en a pas. */
export function prendreLaCase(p: Projet, tranche: number, f: number, l: LigneDeKit): Operation | null {
  const c = l.cases[f];
  return c === undefined ? null : prendreUnFut(p, tranche, f, c);
}

/** Où mène une flèche, de cette case (la colonne −1 : le nom du kit) ; null : ce n'en est pas une. */
export function caseVoisine(
  ou: { readonly ligne: number; readonly colonne: number },
  key: string,
  lignes: number,
): { readonly ligne: number; readonly colonne: number } | null {
  const [dl, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[key] ?? [];
  if (dl === undefined || dc === undefined) return null;
  return {
    ligne: Math.min(Math.max(ou.ligne + dl, 0), lignes - 1),
    colonne: Math.min(Math.max(ou.colonne + dc, -1), FUTS.length - 1),
  };
}
