// Où la pieuvre regarde quand elle nous suit (« veille-suit ») : la souris, ou le doigt sur l'iPad. Ses yeux y vont sans
// sauter ; et quand plus rien ne bouge, c'est nous qu'elle regarde.

/** Le dessin qui nous suit, et qu'on peut toucher. */
export const SUIT = 'veille-suit';

/** En points de la dalle : droit devant elle, vers nous. */
const NOUS = [64, 30] as const;
/** Plus rien n'a bougé depuis ce temps, en secondes : elle revient à nous. */
const LASSE = 4;
/** La part du chemin que font ses yeux en une seconde, en puissance d'e. */
const VIVACITE = 11;
/** Une souris à l'autre bout de l'écran ne la fait pas regarder plus loin que cela. */
const LOIN = 160;

export class Suivi {
  private cible: readonly [number, number] = NOUS;
  private ici: [number, number] = [...NOUS];
  private vuA = -Infinity;
  /** Il est là, à l'instant « n », en points de la dalle ; il peut être hors d'elle. */
  viser(x: number, y: number, n: number): void {
    if (!Number.isFinite(x + y)) return;
    const borner = (v: number, milieu: number): number => Math.min(Math.max(v, milieu - LOIN), milieu + LOIN);
    this.cible = [borner(x, NOUS[0]), borner(y, NOUS[1])];
    this.vuA = n;
  }
  /** Quelqu'un bouge en ce moment. */
  attentive(n: number): boolean {
    return n - this.vuA < LASSE;
  }
  /** Une image de plus, « dt » secondes après l'autre : où vont ses yeux. */
  avancer(n: number, dt: number): readonly [number, number] {
    const [x, y] = this.attentive(n) ? this.cible : NOUS;
    const k = 1 - Math.exp(-dt * VIVACITE);
    this.ici = [this.ici[0] + (x - this.ici[0]) * k, this.ici[1] + (y - this.ici[1]) * k];
    return this.ici;
  }
}
