// La feuille des sons contre grille/Sons.png : la Mélodie du morceau des maquettes, « Doux » allumé, le Siffleur
// écouté, sa troisième variation tenue. Tout se pose par de vrais clics dans la feuille.
import type { VueGrille } from '../../galerie/grille/types';

/** La feuille de la planche : 1168 × 640, centrée sous la barre. */
const [X, Y] = [136, 156];

/** Touche ce qui répond au sélecteur, dès qu'il est là et qu'il se touche (les variations se font en un instant). */
async function toucher(o: { souffler(): Promise<void> }, selecteur: string): Promise<void> {
  for (let k = 0; k < 200; k++) {
    const e = document.querySelector<HTMLButtonElement>(selecteur);
    if (e !== null && !e.disabled) {
      e.click();
      await o.souffler();
      return;
    }
    await new Promise((ok) => setTimeout(ok, 50));
  }
  throw new Error(`rien à toucher : ${selecteur}`);
}

export const VUES: readonly VueGrille[] = [
  {
    nom: 'Sons',
    planche: 'grille/Sons',
    etat: { piste: 3, feuille: 'sons' },
    poser: async (o) => {
      await toucher(o, '[data-caractere="doux"]');
      await toucher(o, '[data-son="solos/siffleur"]');
      await toucher(o, '[data-variation="3"]');
    },
    zones: {
      'l’en-tête': { x: X + 20, y: Y + 14, largeur: 1128, hauteur: 40 },
      'les familles et leur compte': { x: X + 20, y: Y + 64, largeur: 172, hauteur: 420 },
      'la recherche et les caractères': { x: X + 210, y: Y + 64, largeur: 656, hauteur: 76 },
      'les deux premières rangées de tuiles': { x: X + 204, y: Y + 147, largeur: 668, hauteur: 200 },
      'les rangées suivantes': {
        x: X + 204,
        y: Y + 347,
        largeur: 668,
        hauteur: 200,
        permis: 0.07,
        raison:
          'la planche remplit ses seize cases avec des sons sans « Doux » ; le filtre, le vrai, en garde neuf en Solos',
      },
      'la fiche : le son et ses macros': { x: X + 884, y: Y + 64, largeur: 264, hauteur: 280 },
      'la fiche : les variations': {
        x: X + 884,
        y: Y + 344,
        largeur: 264,
        hauteur: 110,
        permis: 0.05,
        raison: 'les huit dessins sont ceux des vraies variations du Siffleur, la planche en invente',
      },
      'la fiche : le bas et ses boutons': { x: X + 884, y: Y + 520, largeur: 264, hauteur: 96 },
    },
  },
];
