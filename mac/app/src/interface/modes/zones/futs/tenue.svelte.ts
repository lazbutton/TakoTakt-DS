// Ce qu'on tient du doigt sur les fûts : « Fill », un fût qui roule. À la souris, tant que le bouton est enfoncé ; au
// clavier, Entrée ou la barre d'espace, tant que la touche l'est. Quoi qu'il arrive (la souris sort, la fenêtre perd la
// main, une feuille s'ouvre, l'élément s'en va), il se lâche. Se crée dans un composant.
//
//   const tenue = new Tenue({ prendre: () => live.relancer(true), lacher: () => live.relancer(false) });
//   <button {...tenue.evenements}>
import { untrack } from 'svelte';

import { lieux } from '../../../etat/lieux.svelte';

export interface GesteTenu {
  /** « haut » : où l'on a pris, de 0 (en bas) à 1 ; au clavier, null. */
  readonly prendre: (haut: number | null) => void;
  /** De combien on a glissé à droite depuis la prise, en points. */
  readonly glisser?: (dx: number) => void;
  readonly lacher: () => void;
}

const deTenue = (e: KeyboardEvent): boolean => e.key === 'Enter' || e.key === ' ';

export class Tenue {
  /** C'est nous qui le tenons, et non un contrôleur. */
  private x: number | null = null;

  constructor(private readonly geste: GesteTenu) {
    $effect(() => {
      const lacher = (): void => this.lacher();
      window.addEventListener('blur', lacher);
      return () => {
        window.removeEventListener('blur', lacher);
        lacher();
      };
    });
    $effect(() => {
      if (lieux.feuille !== null) untrack(() => this.lacher());
    });
  }

  private prendre(x: number, haut: number | null): void {
    if (this.x !== null) return;
    this.x = x;
    this.geste.prendre(haut);
  }
  readonly lacher = (): void => {
    if (this.x === null) return;
    this.x = null;
    this.geste.lacher();
  };

  readonly evenements = {
    onpointerdown: (e: PointerEvent & { currentTarget: HTMLElement }): void => {
      if (e.button !== 0 || e.ctrlKey) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const { bottom, height } = e.currentTarget.getBoundingClientRect();
      this.prendre(e.clientX, Math.min(Math.max((bottom - e.clientY) / Math.max(height, 1), 0), 1));
    },
    onpointermove: (e: PointerEvent): void => {
      if (this.x !== null) this.geste.glisser?.(e.clientX - this.x);
    },
    onpointerup: this.lacher,
    onpointercancel: this.lacher,
    onlostpointercapture: this.lacher,
    onkeydown: (e: KeyboardEvent): void => {
      if (!deTenue(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.prendre(0, null);
    },
    onkeyup: (e: KeyboardEvent): void => {
      if (deTenue(e)) this.lacher();
    },
    onblur: this.lacher,
  };
}
