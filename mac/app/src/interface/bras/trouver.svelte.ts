// Les pages et les feuilles, trouvées seules (page.ts dit comment en poser une).
import type { Page } from './page';

const PAGES = import.meta.glob<{ page: Page }>('./pages/*/page.ts', { eager: true });
const FEUILLES = import.meta.glob<{ feuille: Page }>('./feuilles/*/feuille.ts', { eager: true });

/** Celles qu'un essai a posées par-dessus. */
let pages = $state.raw<Readonly<Record<string, Page>>>({});
let feuilles = $state.raw<Readonly<Record<string, Page>>>({});

// Lues au moment où on les demande, jamais au chargement : une page importe l'état, qui importe ce fichier.
export const pageDeLOnglet = (onglet: string): Page | null =>
  pages[onglet] ?? PAGES[`./pages/${onglet}/page.ts`]?.page ?? null;
export const feuilleDe = (nom: string): Page | null =>
  feuilles[nom] ?? FEUILLES[`./feuilles/${nom}/feuille.ts`]?.feuille ?? null;

/** Pose une page de plus : pour les essais, qui jugent le socle sans attendre celles qui manquent. */
export function poserUnePage(onglet: string, page: Page): void {
  pages = { ...pages, [onglet]: page };
}
export function poserUneFeuille(nom: string, feuille: Page): void {
  feuilles = { ...feuilles, [nom]: feuille };
}
