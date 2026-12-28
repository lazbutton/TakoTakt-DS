// Ce qu'est le bras choisi : un autre type garde ses pas (S512). Dessous : l'écouter seul, le copier, l'ôter.
import { instrumentDe } from '../../../etabli/pistes/loi';
import { atelier } from '../../../etat/atelier.svelte';
import { pageDeQuiJoue } from '../../../pupitre/pages';
import { BRAS } from '../../../textes/bras-socle';
import { bras } from '../../etat.svelte';
import { changerDeType, copier, estSeule, isoler, oter, peutChanger, seCopie, sOte, typeDe } from '../../gestes';
import type { Page } from '../../page';
import { couleurDuBras } from '../../traits';
import { dessinerLesTypes } from './types';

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
      (sorte) => (peutChanger(t, sorte) ? () => void changerDeType(t, sorte) : null),
      [
        { mot: BRAS.actes.fini, faire: () => bras.fermer() },
        { mot: BRAS.actes.seule, faire: () => isoler(t), la: estSeule(t) },
        { mot: BRAS.actes.copier, faire: seCopie(t) ? () => copier(t) : null },
        { mot: BRAS.actes.oter, faire: sOte(t) ? () => oter(t) : null },
      ],
    );
  },
  dessin() {
    const t = atelier.piste;
    const i = instrumentDe(atelier.projet, t);
    return i === null ? null : pageDeQuiJoue(t, i.dessin, () => atelier.joue);
  },
};
