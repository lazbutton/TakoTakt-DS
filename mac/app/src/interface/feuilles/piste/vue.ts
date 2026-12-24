// « Nouvelle piste » contre compo/CompoAjouter. La planche propose une batterie à un morceau qui en a une : elle est
// grisée ici (la fiche le demande), et c'est une autre sorte que la feuille montre. La planche se compare donc à un
// morceau sans batterie, pour la feuille elle-même ; et au morceau entier, pour la place demandée, dans la bande.
import type { VueCompo } from '../../modes/vues';

const BATTERIE = 4;
/** Un clic sur la place libre 7. */
const demander = (): void => document.querySelector<HTMLElement>('button[data-place="7"]')?.click();

export const VUES_COMPO: readonly VueCompo[] = [
  {
    nom: 'PisteDePlus',
    planche: 'compo/CompoAjouter',
    poser: async ({ atelier, souffler }) => {
      atelier.faire({ op: 'retirer_piste', tranche: BATTERIE });
      await souffler();
      // Il reste cinq pistes : la place 6 est libre aussi, et la feuille dit où ira celle qu'on demande à la 7.
      demander();
      await souffler();
    },
    zones: {
      'la feuille': {
        x: 726,
        y: 564,
        largeur: 654,
        hauteur: 182,
        permis: 0.02,
        raison:
          'la planche écrase l’icône de la Basse sous trois lignes de texte : deux ici, et l’icône entière ; et la ' +
          'piste demandée à la place 7 d’un morceau de cinq ira à la 6, que la feuille dit',
      },
    },
  },
  {
    nom: 'PisteDePlusPlace',
    planche: 'compo/CompoAjouter',
    poser: async ({ souffler }) => {
      demander();
      await souffler();
    },
    zones: { 'la place demandée, et la suivante': { x: 970, y: 746, largeur: 322, hauteur: 138 } },
  },
];
