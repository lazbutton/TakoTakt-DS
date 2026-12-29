// Sous chaque colonne de LIVE, son volume, M et S : ceux de MIX (../mix/colonnes.ts), à d'autres places ; puis ce qui sort.
import { atelier } from '../../etat/atelier.svelte';
import { LIVE as T } from '../../textes/bureau-live';
import { GENERAL } from '../mix/chaine';
import type { Colonne } from '../mix/colonnes';
import { BRAS_MAX } from '../place';
import { couleurDuBras } from '../traits';
import { CASES, colonne } from './scenes';

export function lesColonnes(l: number): readonly Colonne[] {
  const w = colonne(l);
  const bras = Array.from({ length: BRAS_MAX }, (_, i): Colonne => {
    const tranche = atelier.places[i] ?? null;
    const teinte = tranche === null ? null : couleurDuBras(i + 1);
    return { cx: CASES + (i + 0.5) * w, l: w, tranche, place: i + 1, nom: '', teinte };
  });
  const tout = { cx: CASES + (BRAS_MAX + 0.5) * w, l: w - 8, tranche: GENERAL, place: 0, nom: T.tout, teinte: null };
  return [...bras, tout];
}
