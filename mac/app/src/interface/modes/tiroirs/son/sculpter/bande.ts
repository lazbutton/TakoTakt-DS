// La bande citron d'un réglage : ce que balaient les fils qui le visent, et où ils en sont. La loi est celle de
// l'ancien écran Son (ecrans/son/modulations.ts), pour tous les rangs : elle ne connaît que des identifiants sans
// rang, et un but s'écrit « echo.melange@2 » dès que le sien n'est pas 0. On ne lui donne donc que les fils de ce
// réglage-ci, son rang ôté. Essayé dans essais/unitaires/grille-sculpter.test.ts.
import type { IdReglage } from '../../../../../gen/registre';
import { lireCible, type Son } from '../../../../../modele';
import type { Modulation } from '../../../../composants/Jauge.svelte';
import { balayage } from '../../../../ecrans/son/modulations';
import type { Modulations } from '../../../../etat/regards.svelte';

/** « rang » : l'emplacement d'un effet, le fût ; « base » : la valeur réglée. undefined : aucun fil ne le mène. */
export function bandeDe(
  son: Son | undefined,
  id: IdReglage,
  rang: number,
  base: number,
  modulations: Modulations | null = null,
): Modulation | undefined {
  const fils = (son?.fils ?? []).flatMap((f) => {
    if (f === null) return [];
    const cible = lireCible(f.cible);
    return cible.id === id && cible.rang === rang ? [{ ...f, cible: id }] : [];
  });
  return balayage(fils, id, base, { modulations, son });
}
