// CATCH et SHUFFLE, à l'écran. Ce qu'attraper veut dire est à l'iPhone (../../bras/boucle/capture.svelte.ts) : les
// dernières mesures entendues, de tout ou d'un bras, en deviennent un, ce qu'il porte se tait, et un seul « défaire » rend le tout.
import { untrack } from 'svelte';

import { capture } from '../../bras/boucle/capture.svelte';
import { dOu, laDuree, quoi } from '../../bras/boucle/choix';
import { atelier } from '../../etat/atelier.svelte';
import { BOUCLE as T } from '../../textes/bras-boucle';
import { bureau } from '../etat.svelte';
import type { Contexte } from '../page';
import { BLANC, CLAIR, FAIBLE, largeurMot, lib, mot, sous } from '../traits';
import { melanger } from './tranches';

/** CATCH : ce qu'on vient d'entendre prend la place de cette boucle-ci. Dessous, ce qu'elle prendra, ou ce qu'elle
 * attend ; à côté, combien de mesures, et de qui. */
export function attraperIci(X: Contexte, x: number, y: number, l: number, h: number): void {
  const m = y + h / 2;
  const { mot: dit, ecoute } = capture;
  mot(X.E, x + 8, m - 12, T.attraper, { n: BLANC });
  const w = lib(X.E, x + 8, m + 4, dit ?? quoi(), { n: dit === null ? FAIBLE : CLAIR, z: 1.25 });
  if (ecoute) sous(X.E, x + 8, x + 8 + w, m + 14, { attend: true });
  const tranche = atelier.piste;
  X.cible(x, y, l, h, { nom: T.attraper, faire: () => capture.demander(tranche) });
}

/** Combien de mesures, et de qui. */
export function lesChoix(X: Contexte, x: number, y: number, l: number, h: number): void {
  laDuree(X, x, y, l / 2, h);
  dOu(X, x + l / 2, y, l / 2, h);
}

/** CATCH et ses deux choix, sur une rangée large de « l ». */
export function attraperEtChoisir(X: Contexte, x: number, l: number, h: number): void {
  attraperIci(X, x, 0, 108, h);
  lesChoix(X, x + 108, 0, l - 108, h);
}

export const MELANGER = largeurMot(T.melanger, 1.5) + 10;
/** SHUFFLE, à la place d'IDEA : ses tranches dans un autre ordre. */
export function motMelanger(X: Contexte, x: number, h: number): void {
  lib(X.E, x + MELANGER / 2, h / 2 - 3.5, T.melanger, { n: CLAIR, a: 'c' });
  X.cible(x, 0, MELANGER, h, { nom: T.melanger, faire: melanger });
}

// La feuille où l'on demandait un bras de plus s'est refermée : on n'en attend plus.
$effect.root(() => {
  let avant: string | null = null;
  $effect(() => {
    const { feuille } = bureau;
    untrack(() => {
      if (avant === 'neuf' && feuille !== 'neuf' && capture.ecoute) capture.oublier();
      avant = feuille;
    });
  });
});
