// Ce qu'est le bras choisi : un autre type garde ses pas (S512).
import { joueLEntree } from '../../../../modele';
import { capture } from '../../../bras/boucle/capture.svelte';
import { gardeEnKit } from '../../../bras/boucle/loi';
import { atelier } from '../../../etat/atelier.svelte';
import { BUREAU as T } from '../../../textes/bureau-socle';
import { quiJoueCeBras } from '../../dessin';
import { bureau } from '../../etat.svelte';
import { basculerLEntreeDuBras, changerLeType, peutChanger, rendreLaBoucle, typeDe, type Type } from '../../gestes';
import type { Lieu } from '../../page';
import { couleurDuBras } from '../../traits';
import { zonesDesTypes } from './types';

/** Ce que fait un type touché ; null : il ne se prend pas. */
function prendre(t: number, type: Type): (() => void) | null {
  if (type !== 'boucle') return peutChanger(t, type) ? () => void changerLeType(t, type) : null;
  if (typeDe(t) === 'boucle') return null;
  // Il en a déjà été une : elle revient telle quelle. CATCH, à droite, en prend une autre.
  if (gardeEnKit(atelier.projet, t) === 'boucle') return () => rendreLaBoucle(t);
  return attrape(t) ? () => capture.demander(t) : null;
}
const attrape = (t: number): boolean =>
  typeDe(t) !== 'batterie' &&
  gardeEnKit(atelier.projet, t) !== 'boucle' &&
  typeDe(t) !== 'boucle' &&
  capture.prendrait(t);

export const feuille: Lieu = {
  besoins: () => ({ bras: true, droite: false, bas: 0 }),
  zones: (b) =>
    zonesDesTypes(
      b,
      () => quiJoueCeBras(atelier.piste),
      () => {
        const t = atelier.piste;
        return {
          teinte: couleurDuBras(bureau.place),
          la: typeDe(t),
          prendre: (type) => prendre(t, type),
          attrape: attrape(t),
          entree: { la: joueLEntree(atelier.projet, t), faire: basculerLEntreeDuBras(t) },
          fermer: { mot: T.fini, faire: () => bureau.fermer() },
        };
      },
    ),
};
