// La hauteur sous laquelle une page de Sculpter défile au lieu de se tasser jusqu'à couper ses réglages. Les pages ont
// été dessinées pour 578 de haut ; le tiroir leur en donne de 268 à 533 (LISEZMOI.md, « Ce qui tient »). Mesurées dans
// la galerie ; essais/app/compo-son-en-grand.test.ts vérifie qu'à ces hauteurs rien n'est coupé, à chaque taille.
import type { Page } from './sculpter/etat.svelte';

/** Jusqu'à cette hauteur de fenêtre, les rangées perdent leur air (leurs « max-height: 820px »). */
export const FENETRE_BASSE = 820;

/** Dans une fenêtre haute, puis dans une fenêtre basse. */
type Hauteurs = readonly [haute: number, basse: number];

const INSTRUMENT: Readonly<Record<Page, Hauteurs>> = {
  essentiel: [340, 340],
  source: [345, 315],
  filtres: [320, 315],
  mouvement: [320, 320],
  effets: [270, 270],
  // Sous 440, la page du fût se serre (pages/fut/Page.svelte) : à 1440 × 900, elle tient.
  fut: [400, 400],
};
/** À la batterie : ses rangées ne sont pas les mêmes. */
const KIT: Partial<Record<Page, Hauteurs>> = { essentiel: [365, 335], mouvement: [120, 120] };

/** Hors « Expert » (S213), L'essentiel a la rangée des effets de plus ; à la batterie, à la place de « Le reste ». */
const AU_PLUS_SIMPLE: Partial<Record<Page, Hauteurs>> = { essentiel: [464, 450] };
const KIT_AU_PLUS_SIMPLE: Partial<Record<Page, Hauteurs>> = { essentiel: [399, 370] };

export const hauteurDe = (page: Page, kit: boolean, basse: boolean, simple: boolean): number =>
  ((simple ? (kit ? KIT_AU_PLUS_SIMPLE : AU_PLUS_SIMPLE)[page] : undefined) ??
    (kit ? KIT[page] : undefined) ??
    INSTRUMENT[page])[basse ? 1 : 0];
