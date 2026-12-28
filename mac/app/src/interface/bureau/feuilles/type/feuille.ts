// Ce qu'est le bras choisi : un autre type garde ses pas (S512).
import { instrumentDe } from '../../../etabli/pistes/loi';
import { atelier } from '../../../etat/atelier.svelte';
import { pageDeQuiJoue } from '../../../pupitre/pages';
import { BUREAU as T } from '../../../textes/bureau-socle';
import { bureau } from '../../etat.svelte';
import { changerLeType, peutChanger, typeDe } from '../../gestes';
import type { Lieu } from '../../page';
import { couleurDuBras } from '../../traits';
import { zonesDesTypes } from './types';

export const feuille: Lieu = {
  besoins: () => ({ bras: true, droite: false, bas: 0 }),
  zones: (b) =>
    zonesDesTypes(
      b,
      () => {
        const t = atelier.piste;
        const i = instrumentDe(atelier.projet, t);
        return i === null ? null : pageDeQuiJoue(t, i.dessin, () => atelier.joue);
      },
      () => {
        const t = atelier.piste;
        return {
          teinte: couleurDuBras(bureau.place),
          la: typeDe(t),
          prendre: (sorte) => (peutChanger(t, sorte) ? () => void changerLeType(t, sorte) : null),
          fermer: { mot: T.fini, faire: () => bureau.fermer() },
        };
      },
    ),
};
