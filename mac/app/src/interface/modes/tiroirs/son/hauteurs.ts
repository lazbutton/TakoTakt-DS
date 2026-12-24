// La hauteur sous laquelle une page de Sculpter défile au lieu de se tasser jusqu'à couper ses réglages. Les pages ont
// été dessinées pour 578 de haut ; le tiroir leur en donne de 268 à 533 (LISEZMOI.md, « Ce qui tient »). Mesurées dans
// la galerie ; essais/app/compo-son-en-grand.test.ts vérifie qu'à ces hauteurs rien n'est coupé, à chaque taille.
import type { Page } from '../../../lieux/sculpter/etat.svelte';

const INSTRUMENT: Readonly<Record<Page, number>> = {
  essentiel: 340,
  // Plus bas, la note de « Mélange » (deux lignes) passe sous « ⋯ 6 de plus ».
  source: 390,
  filtres: 320,
  mouvement: 320,
  effets: 270,
  fut: 470,
};
/** À la batterie : ses rangées ne sont pas les mêmes. */
const KIT: Partial<Record<Page, number>> = { essentiel: 370, mouvement: 120 };

export const hauteurDe = (page: Page, kit: boolean): number =>
  kit ? (KIT[page] ?? INSTRUMENT[page]) : INSTRUMENT[page];
