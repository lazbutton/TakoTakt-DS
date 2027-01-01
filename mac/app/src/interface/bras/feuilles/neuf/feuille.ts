// Un bras de plus : on dit ce qu'il est, et il pousse. Un type qui n'a plus de place est éteint. FILES : il naît d'un fichier à
// soi (../../fichiers/).
import { atelier } from '../../../etat/atelier.svelte';
import { secondes } from '../../../pupitre/morceau';
import { FICHIERS } from '../../../textes/bras-fichiers';
import { BRAS } from '../../../textes/bras-socle';
import { capture } from '../../boucle/capture.svelte';
import { bras } from '../../etat.svelte';
import { fichiers } from '../../fichiers/fichiers.svelte';
import { ajouter, ajouterLEntree, tient, type Type } from '../../gestes';
import type { Page } from '../../page';
import { couleurDuBras } from '../../traits';
import { dessinerLesTypes } from '../type/types';

/** Le moment du dessin où le bras a poussé, en pas. */
const POUSSE = 4;

const prendre = (type: Type): (() => void) | null => {
  if (type === 'boucle') return tient('batterie') ? () => capture.demander() : null;
  return tient(type) ? () => void ajouter(type) : null;
};

export const feuille: Page = {
  besoins: () => ({ page: 190, bande: 0, rail: true }),
  dessiner(X, y, h) {
    // Le premier bras d'un morceau vide ne se refuse pas.
    const fermer = atelier.places.length > 0 ? () => bras.fermer() : null;
    dessinerLesTypes(
      X,
      y,
      h,
      couleurDuBras(atelier.places.length + 1),
      null,
      (type) => prendre(type),
      [
        { mot: BRAS.actes.fermer, faire: fermer },
        { mot: FICHIERS.ouvrir, faire: tient('melodie') || tient('batterie') ? () => fichiers.ouvrir(true) : null },
      ],
      tient('batterie'),
      { la: false, faire: tient('melodie') ? () => void ajouterLEntree() : null },
    );
  },
  dessin: () => ({
    ecran: 'annonce-pousse',
    molette: -1,
    tranche: atelier.piste,
    cle: 'neuf',
    etat: () => ({ v: [0, 0, 0, 0], rang: Math.min(atelier.places.length + 1, 8), t: secondes(POUSSE) }),
    pas: () => POUSSE,
  }),
};
