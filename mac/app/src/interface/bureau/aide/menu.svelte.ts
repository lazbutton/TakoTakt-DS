// Le menu du clic droit : ce qu'on peut faire de ce qu'on vient de toucher, en mots, avec les raccourcis. Un clic sur une ligne
// la fait et le referme ; un clic ailleurs, Échap, une autre touche, un autre lieu le referment sans rien faire. Les flèches et
// Entrée y vont aussi.
import { ecran } from '../ecran.svelte';
import type { Cible, Geste, LigneDeMenu, Point } from '../souris';
import { estDirect, lacherCeQuiJoue, lignesDe } from './menus';

/** Ce qu'on touche du menu commence ainsi ; son fond, d'un bord à l'autre de la fenêtre, prend le clic qui le referme. */
export const FOND = 'menu, le fond';
export const nomDeLaLigne = (l: LigneDeMenu): string => `menu : ${l.mot}`;
const DU_MENU = /^menu( :|, )/;

export interface Ouvert {
  /** La cible dont il parle. */
  readonly de: string;
  /** Où était la souris, en unités de la fenêtre. */
  readonly ou: Point;
  readonly lignes: readonly LigneDeMenu[];
}

class Menu {
  ouvert = $state.raw<Ouvert | null>(null);
  /** La ligne que disent les flèches ; −1 : aucune. */
  ligne = $state.raw(-1);

  /** Le bouton droit sur « q ». Rend vrai si le menu s'en charge. */
  demander(q: Cible, g: Geste, ou: Point): boolean {
    lacherCeQuiJoue();
    if (DU_MENU.test(q.nom)) {
      // Il en a déjà un devant lui : celui de ce qu'il y a dessous le remplace.
      const dessous = ecran.cibles.findLast(
        (x) => !DU_MENU.test(x.nom) && ou.x >= x.x && ou.x < x.x + x.l && ou.y >= x.y && ou.y < x.y + x.h,
      );
      this.fermer();
      if (dessous === undefined || q.nom !== FOND) return true;
      const la = { ...g, ...(dessous.vers?.(ou.x, ou.y) ?? ou) };
      if (!this.demander(dessous, la, ou)) dessous.droit?.(la);
      return true;
    }
    if (estDirect(q)) return false;
    const lignes = lignesDe(q, g);
    this.ligne = -1;
    this.ouvert = lignes.length === 0 ? null : { de: q.nom, ou, lignes };
    return true;
  }
  fermer(): void {
    if (this.ouvert !== null) this.ouvert = null;
  }
  faire(l: LigneDeMenu): void {
    this.fermer();
    l.faire();
  }

  /** Vrai : la touche est au menu. */
  touche(e: KeyboardEvent): boolean {
    const o = this.ouvert;
    if (o === null || ['Shift', 'Meta', 'Alt', 'Control', 'CapsLock'].includes(e.key)) return false;
    const n = o.lignes.length;
    switch (e.key) {
      case 'Escape':
        this.fermer();
        return true;
      case 'ArrowDown':
        this.ligne = (this.ligne + 1) % n;
        return true;
      case 'ArrowUp':
        this.ligne = (Math.max(this.ligne, 0) + n - 1) % n;
        return true;
      case 'Enter': {
        const l = o.lignes[this.ligne];
        // Par la souris : ce qu'un clic pardonne, Entrée le pardonne aussi.
        const q = l === undefined ? undefined : ecran.cibles.findLast((x) => x.nom === nomDeLaLigne(l));
        if (q === undefined) this.fermer();
        else {
          ecran.souris.appuyer(q.x + q.l / 2, q.y + q.h / 2, e.timeStamp);
          ecran.souris.lacher();
        }
        return true;
      }
    }
    this.fermer();
    return false;
  }
}
export const menu = new Menu();
