// VIEW : ce que montre le téléphone couché. Douze vues du morceau ; en haut, celle qu'on a choisie.
import { pageDUneVue } from '../../../pupitre/pages';
import { VIEW as T } from '../../../textes/bras-view';
import type { Page } from '../../page';
import { couche, VUES } from '../../spectacle/couche.svelte';
import { choix, CLAIR, lib, MOT } from '../../traits';

const [MARGE, COLONNE, COLONNES] = [4, 82.6, 3];
const RANGS = Math.ceil(VUES.length / COLONNES);

export const page: Page = {
  besoins: () => ({ page: 150, bande: 46, rail: false }),
  dessiner(X, y, h) {
    const { E } = X;
    const r = h / (RANGS + 1);
    for (const [k, vue] of VUES.entries()) {
      const [x, yy] = [MARGE + (k % COLONNES) * COLONNE, y + Math.floor(k / COLONNES) * r];
      choix(E, x + COLONNE / 2, yy + r / 2 - 6, T.vues[vue], vue === couche.vue, { z: 2, n: MOT });
      X.cible(x, yy, COLONNE, r, { nom: `vue ${T.vues[vue]}`, faire: () => couche.choisir(vue) });
    }
    lib(E, 128, y + RANGS * r + r / 2 - 4, T.tourner, { n: CLAIR, a: 'c' });
  },
  dessin: () => pageDUneVue(couche.vue),
  // Comme couché : un toucher passe à la suivante.
  surLeDessin: () => ({ nom: 'dessin', faire: () => couche.suivante() }),
};
