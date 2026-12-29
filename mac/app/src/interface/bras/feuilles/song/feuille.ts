// La feuille du morceau (S540) : le nom, en haut à gauche, l'ouvre. Sept vues, une à la fois ; tout est dans
// ../../morceau/ (son LISEZMOI.md).
import { morceau, type Vue } from '../../morceau/etat.svelte';
import { leDossier } from '../../morceau/vues/dossier';
import { leMorceau } from '../../morceau/vues/morceau';
import { leNeuf } from '../../morceau/vues/neuf';
import { laListe } from '../../morceau/vues/ouvrir';
import { lePartage } from '../../morceau/vues/partager';
import { lesReglages } from '../../morceau/vues/reglages';
import { leSeul } from '../../morceau/vues/un';
import type { Page } from '../../page';

const VUES: Readonly<Record<Vue, Page>> = {
  morceau: leMorceau,
  neuf: leNeuf,
  ouvrir: laListe,
  un: leSeul,
  dossier: leDossier,
  partager: lePartage,
  reglages: lesReglages,
};
const ici = (): Page => VUES[morceau.vue];

export const feuille: Page = {
  besoins: () => ici().besoins(),
  dessiner: (X, y, h) => ici().dessiner(X, y, h),
  dessin: () => ici().dessin(),
  surLeDessin: () => ici().surLeDessin?.() ?? null,
};
