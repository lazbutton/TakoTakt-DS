// Un doigt sur le dessin du haut, quand il règle : il tremble sans rien faire, puis il glisse ; levé sans avoir glissé,
// c'est un toucher. Le même geste que dans SOUND (../sound/haut.ts), pour ce que STEPS y montre.
import type { Actes } from '../doigts';
import { SEUILS } from '../doigts';
import { ecran } from '../ecran.svelte';

/** La dalle : 128 points de large, quatre molettes. */
export const [DALLE, COLONNE] = [128, 32];

export interface Suite {
  /** Il a fait « traversees » largeurs de dessin, vers la droite ou vers le haut. */
  readonly glisser: (traversees: number, numero: number) => void;
  /** Un toucher, sur cette molette du dessin (0 à 3). */
  readonly toucher?: (molette: number) => void;
}
interface Doigt {
  readonly suite: Suite;
  readonly x0: number;
  readonly y0: number;
  x: number;
  y: number;
  glisse: boolean;
}
let doigt: Doigt | null = null;
/** « suite » : demandée à la pose, et gardée jusqu'au lever, même si l'écran a changé entre-temps ; null : rien ici. */
export const surLaDalle = (suite: () => Suite | null): Actes => ({
  nom: 'dessin',
  suivre(x, y, debut, numero) {
    if (debut) {
      const s = suite();
      doigt = s === null ? null : { suite: s, x, y, x0: x, y0: y, glisse: false };
    }
    if (doigt === null) return;
    if (!doigt.glisse) {
      const { dessin, s } = ecran.place;
      if (Math.hypot(x - doigt.x0, y - doigt.y0) * dessin.z * s < SEUILS.glisse) return;
      Object.assign(doigt, { x, y, glisse: true });
      return;
    }
    doigt.suite.glisser((x - doigt.x - (y - doigt.y)) / DALLE, numero);
  },
  lacher(annule) {
    const d = doigt;
    doigt = null;
    if (d === null || d.glisse || annule) return;
    d.suite.toucher?.(Math.min(Math.max(Math.floor(d.x0 / COLONNE), 0), 3));
  },
});
