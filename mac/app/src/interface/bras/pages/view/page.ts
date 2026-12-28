// VIEW : ce que montre le téléphone couché. Douze vues du morceau ; en haut, celle qu'on a choisie ; TOOLS, l'établi à la
// place du spectacle (../../spectacle/couche.svelte.ts).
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
    const spectacle = couche.montre === 'spectacle';
    for (const [k, vue] of VUES.entries()) {
      const [x, yy] = [MARGE + (k % COLONNES) * COLONNE, y + Math.floor(k / COLONNES) * r];
      choix(E, x + COLONNE / 2, yy + r / 2 - 6, T.vues[vue], spectacle && vue === couche.vue, { z: 2, n: MOT });
      X.cible(x, yy, COLONNE, r, { nom: `vue ${T.vues[vue]}`, faire: () => couche.choisir(vue) });
    }
    const [yb, x] = [y + RANGS * r, MARGE + 2 * COLONNE];
    lib(E, MARGE + COLONNE, yb + r / 2 - 4, T.tourner, { n: CLAIR, a: 'c' });
    choix(E, x + COLONNE / 2, yb + r / 2 - 6, T.etabli, !spectacle, { z: 2, n: MOT });
    X.cible(x, yb, COLONNE, r, { nom: `vue ${T.etabli}`, faire: () => couche.montrer('etabli') });
  },
  dessin: () => pageDUneVue(couche.vue),
  // Comme couché : un toucher passe à la suivante.
  surLeDessin: () => ({ nom: 'dessin', faire: () => couche.suivante() }),
};
