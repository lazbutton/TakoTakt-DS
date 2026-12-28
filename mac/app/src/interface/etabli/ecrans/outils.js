// Les outils de dessin du Pupitre (interface/pupitre/ecrans/), tels quels, pour les quatre écrans de ce dossier. Leurs
// fichiers n'ont pas tous leurs types : ceux-ci sont dans outils.d.ts, et rien n'y est recopié.
export { arc, bezier, borne, cadre, hasard, lisse, mel } from '../../pupitre/ecrans/toile.js';
export {
  fin,
  finADroite,
  finAuCentre,
  grisMot,
  grisNombre,
  largeurFin,
  largeurPetit,
  petit,
  petitADroite,
  petitAuCentre,
} from '../../pupitre/ecrans/lettres.js';
export { mini } from '../../pupitre/ecrans/poulpe.js';

/** Un point posé : `Fine` sait le faire, ses types ne le disent pas. */
export const point = (toile, x, y, n) => toile.pt(x, y, n);
