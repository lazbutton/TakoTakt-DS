// La grille d'une mélodie et d'un kit. BOUCHON de S521 : la ligne et le panneau, sous une place vide.
import type { Page } from '../page';
import { ligne, LIGNE } from '../pas/ligne';
import { dessinDuPanneau, doigtDuPanneau, panneau } from '../pas/panneau';

export const grille: Page = {
  besoins: () => ({ page: 226, bande: 0, rail: true }),
  dessiner(X, y, h) {
    ligne(X, y + h - 42 - LIGNE, LIGNE);
    panneau(X, y + h - 42, 42, 1);
  },
  dessin: dessinDuPanneau,
  surLeDessin: doigtDuPanneau,
};
