// Ce qu'est le bras choisi : un autre type garde ses pas (S512). Dessous : l'écouter seul, le copier, l'ôter, et le
// reste (MORE).
import { joueLEntree } from '../../../../modele';
import { instrumentDe } from '../../../etabli/pistes/loi';
import { atelier } from '../../../etat/atelier.svelte';
import { pageDeQuiJoue } from '../../../pupitre/pages';
import { PLUS } from '../../../textes/bras-plus';
import { BRAS } from '../../../textes/bras-socle';
import { capture } from '../../boucle/capture.svelte';
import { gardeEnKit } from '../../boucle/loi';
import { bras } from '../../etat.svelte';
import {
  basculerLEntree,
  changerDeType,
  copier,
  estSeule,
  isoler,
  oter,
  peutChanger,
  rendreLaBoucle,
  seCopie,
  sOte,
  typeDe,
  type Type,
} from '../../gestes';
import type { Page } from '../../page';
import { couleurDuBras } from '../../traits';
import { dessinerLesTypes } from './types';

/** Ce que fait un type touché ; null : il ne se prend pas. */
function prendre(t: number, type: Type): (() => void) | null {
  if (type !== 'boucle') return peutChanger(t, type) ? () => void changerDeType(t, type) : null;
  if (typeDe(t) === 'boucle') return null;
  // Il en a déjà été une : elle revient telle quelle. CATCH, dans STEPS et dans SOUND, en prend une autre.
  if (gardeEnKit(atelier.projet, t) === 'boucle') return () => rendreLaBoucle(t);
  return attrape(t) ? () => capture.demander(t) : null;
}
const attrape = (t: number): boolean =>
  typeDe(t) !== 'batterie' &&
  gardeEnKit(atelier.projet, t) !== 'boucle' &&
  typeDe(t) !== 'boucle' &&
  capture.prendrait(t);

export const feuille: Page = {
  besoins: () => ({ page: 190, bande: 0, rail: true }),
  dessiner(X, y, h) {
    const t = atelier.piste;
    dessinerLesTypes(
      X,
      y,
      h,
      couleurDuBras(bras.place),
      typeDe(t),
      (type) => prendre(t, type),
      [
        { mot: BRAS.actes.fini, faire: () => bras.fermer() },
        { mot: BRAS.actes.seule, faire: () => isoler(t), la: estSeule(t) },
        { mot: BRAS.actes.copier, faire: seCopie(t) ? () => copier(t) : null },
        { mot: BRAS.actes.oter, faire: sOte(t) ? () => oter(t) : null },
        // Le reste d'un bras : son mélange, son nom, garder son son (feuilles/plus/).
        { mot: PLUS.ouvrir, faire: () => bras.ouvrir('plus') },
      ],
      attrape(t),
      { la: joueLEntree(atelier.projet, t), faire: basculerLEntree(t) },
    );
  },
  dessin() {
    const t = atelier.piste;
    const i = instrumentDe(atelier.projet, t);
    return i === null ? null : pageDeQuiJoue(t, i.dessin, () => atelier.joue);
  },
};
