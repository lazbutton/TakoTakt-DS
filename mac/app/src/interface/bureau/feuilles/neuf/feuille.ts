// Un bras de plus : on dit ce qu'il est, et il pousse. Un type qui n'a plus de place est éteint.
import { capture } from '../../../bras/boucle/capture.svelte';
import { atelier } from '../../../etat/atelier.svelte';
import { secondes } from '../../../pupitre/morceau';
import { BUREAU as T } from '../../../textes/bureau-socle';
import { bureau } from '../../etat.svelte';
import { ajouterUnBras, ajouterUneEntree, tient } from '../../gestes';
import type { Lieu } from '../../page';
import { BRAS_MAX } from '../../place';
import { neuf } from '../../manettes/neuf.svelte';
import { couleurDuBras } from '../../traits';
import { zonesDesTypes } from '../type/types';

/** Le moment du dessin où le bras a poussé, en pas. */
const POUSSE = 4;

export const feuille: Lieu = {
  besoins: () => ({ bras: true, droite: false, bas: 0 }),
  arriver: () => () => neuf.lacher(),
  zones: (b) =>
    zonesDesTypes(
      b,
      () => ({
        ecran: 'annonce-pousse',
        molette: -1,
        tranche: atelier.piste,
        cle: 'neuf',
        etat: () => ({
          v: [0, 0, 0, 0],
          rang: Math.min(atelier.places.length + 1, BRAS_MAX),
          t: secondes(POUSSE),
        }),
        pas: () => POUSSE,
      }),
      () => ({
        teinte: couleurDuBras(atelier.places.length + 1),
        la: neuf.nouvelle?.sorte ?? null,
        prendre: (type) => {
          if (type === 'boucle') return tient('batterie') ? () => capture.demander() : null;
          return tient(type) ? () => void ajouterUnBras(type) : null;
        },
        attrape: tient('batterie'),
        entree: { la: false, faire: tient('melodie') ? () => void ajouterUneEntree() : null },
        // Le premier bras d'un morceau vide ne se refuse pas.
        fermer: atelier.places.length > 0 ? { mot: T.annuler, faire: () => bureau.fermer() } : null,
      }),
    ),
};
