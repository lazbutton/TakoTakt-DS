// Ce que peut être un bras : six types, en deux colonnes. La même feuille change celui qu'on a choisi (« type ») et en
// ajoute un (« neuf »).
import { BRAS } from '../../../textes/bras-socle';
import { capture } from '../../boucle/capture.svelte';
import { dOu, laDuree } from '../../boucle/choix';
import type { Type } from '../../gestes';
import type { Contexte } from '../../page';
import { signe } from '../../signes';
import type { Teinte } from '../../toile';
import { BLANC, choix, CLAIR, ETEINT, FAIBLE, largeurMot, lib, MOT, mot, sous } from '../../traits';

const TYPES = ['accords', 'basse', 'arpege', 'melodie', 'batterie', 'boucle'] as const;
/** Une rangée des types, et le bas de la feuille. */
const [RANGEE, BAS] = [62, 34];
/** Ce que demandent, dessous, les deux choix de CATCH. */
const CHOIX = 30;

export interface Acte {
  readonly mot: string;
  readonly faire: (() => void) | null;
  /** Il est en marche. */
  readonly la?: boolean;
}
/** « la » : ce que le bras est déjà ; « prendre » : null, ce type ne se prend pas ; « attrape » : LOOP
 * attraperait ce qui vient de passer. */
export function dessinerLesTypes(
  X: Contexte,
  y: number,
  h: number,
  teinte: Teinte,
  la: Type | null,
  prendre: (type: Type) => (() => void) | null,
  actes: readonly Acte[],
  attrape: boolean,
): void {
  const { E } = X;
  const choix = attrape ? CHOIX : 0;
  const r = Math.min(RANGEE, (h - BAS - choix) / 3);
  for (const [k, t] of TYPES.entries()) {
    const [x, yy] = [4 + (k % 2) * 124, y + Math.floor(k / 2) * r];
    const m = yy + r / 2;
    const sien = t === la;
    const faire = prendre(t);
    const eteint = faire === null && !sien;
    const [nom, dit] = BRAS.types[t];
    // LOOP dit là pourquoi elle ne vient pas, ou qu'elle écoute.
    const quoi = (t === 'boucle' ? capture.mot : null) ?? dit;
    signe(E, t, x + 16, m, sien ? BLANC : eteint ? ETEINT : MOT, sien ? teinte : null);
    mot(E, x + 32, m - 13, nom, { n: sien ? BLANC : eteint ? ETEINT : CLAIR, z: 2.4 });
    lib(E, x + 32, m + 5, quoi, { n: sien || quoi !== dit ? CLAIR : eteint ? ETEINT : FAIBLE, z: 1.25 });
    if (sien) sous(E, x + 32, x + 32 + largeurMot(nom, 2.4), m + 18, { n: BLANC, teinte });
    if (faire !== null) X.cible(x, yy, 124, r, { nom: `type ${t}`, faire });
  }
  // Sous LOOP : combien de mesures, et de qui.
  if (attrape) {
    laDuree(X, 128, y + 3 * r, 62, choix);
    dOu(X, 190, y + 3 * r, 62, choix);
  }
  const bas = y + 3 * r + choix;
  rangeeDActes(X, bas, y + h - bas, actes, teinte);
}

/** Une rangée de mots qui agissent ; le premier est blanc quand « premier » le dit. */
export function rangeeDActes(
  X: Contexte,
  y: number,
  h: number,
  actes: readonly Acte[],
  teinte: Teinte | null,
  premier = true,
): void {
  const l = 248 / actes.length;
  for (const [k, a] of actes.entries()) {
    const x = 4 + k * l;
    const n = a.faire === null ? ETEINT : premier && k === 0 ? BLANC : CLAIR;
    choix(X.E, x + l / 2, y + h / 2 - 5, a.mot, a.la === true, { n, teinte });
    if (a.faire !== null) X.cible(x, y, l, h, { nom: a.mot, faire: a.faire });
  }
}
