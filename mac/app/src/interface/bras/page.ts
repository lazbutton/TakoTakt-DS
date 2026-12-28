// Ce qu'est une page de l'iPhone debout, et une feuille (ce qui s'ouvre à la place d'une page). Elles se posent seules :
//
//   bras/pages/<nom>/page.ts          export const page: Page = { … }          tracks, steps, sound, chords,
//                                                                              scenes, touch, mix, view
//   bras/feuilles/<nom>/feuille.ts    export const feuille: Page = { … }       bras.ouvrir('<nom>')
//
// Rien à inscrire : la page les trouve à la construction. Un onglet dont la page manque est éteint et ne se touche pas.
//
// Une page dit sa hauteur, dessine sa part, y pose ce qui se touche, et dit quel dessin est en haut :
//
//   export const page: Page = {
//     besoins: () => ({ page: 150, bande: 58, rail: true }),
//     dessiner(X, y, h) {
//       mot(X.E, 6, y, 'CUTOFF');
//       X.cible(4, y, 62, h, { nom: 'cutoff', valeur: () => …, glisser: (d, v0, g) => atelier.regler(a, …, g.numero) });
//     },
//     dessin: () => pageDe(atelier.projet, adresse),
//     surLeDessin: () => ({ nom: 'dessin', valeur: …, glisser: … }),
//   };
//
// Se redessiner. Rien à demander : ce qu'une page lit de l'app (un $state, atelier.projet, bras.croix…) pendant
// qu'elle dessine la fait redessiner quand cela change ; X.pasEntier, à chaque pas de la lecture ; X.pas et X.niveau,
// à chaque image. Lire le moins possible, et X.pasEntier plutôt que X.pas : le reste de l'écran ne bouge pas.
// « dessiner » n'écrit aucun $state. Le dessin du haut, lui, se refait à chaque image tant que la lecture tourne.
import type { Ecran } from '../pupitre/ecrans/tous.js';
import type { Page as PageDuPupitre } from '../pupitre/pages';
import type { Actes } from './doigts';
import type { Besoins } from './place';
import type { Toile } from './toile';

export type { Actes, Geste } from './doigts';
export type { Besoins } from './place';

/** De quoi dessiner sa part : la toile, ce qui se touche, et le temps. */
export interface Contexte {
  readonly E: Toile;
  /** Pose une cible, en unités. La dernière posée est dessus. */
  cible(x: number, y: number, l: number, h: number, actes: Actes): void;
  /** La lecture tourne. */
  readonly joue: boolean;
  /** Le pas du morceau où l'on est, avec sa fraction : redessine à chaque image. */
  readonly pas: number;
  /** Le même, entier : ne redessine qu'à chaque pas. */
  readonly pasEntier: number;
  /** Le niveau d'une tranche, de 0 à 1 : redessine à chaque image. */
  niveau(tranche: number): number;
}
/** Le dessin du haut : une page du Pupitre (../pupitre/pages.ts). « sien » : l'écran qui la dessine, s'il n'est pas au
 * Pupitre (le boulier, d'etabli/ecrans/), comme la propriété « dessin » d'etabli/Brique.svelte ; il reçoit l'état tel
 * que le rend la page, sans rien de sa fiche. */
export type DessinDuHaut = PageDuPupitre & { readonly sien?: Ecran };

export interface Page {
  besoins(): Besoins;
  /** Dessine de y à y + h (en unités, l'écran en fait 256 de large), et y pose ses cibles. */
  dessiner(X: Contexte, y: number, h: number): void;
  /** Le dessin du haut ; null : rien. */
  dessin(): DessinDuHaut | null;
  /** Ce que fait un doigt sur ce dessin ; sans rien : rien. Un glissé compte en unités ; « suivre » reçoit le point de la
   * dalle, de 0 à 128 sur 0 à 64. */
  surLeDessin?(): Actes | null;
}
