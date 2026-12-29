// Une liste qui défile sous le doigt, et continue un peu quand il la lance. Des unités ; « y » : ce qui est passé au-dessus.
/** Ce qu'il reste de l'élan au bout d'une milliseconde, et en dessous de quoi il s'arrête, en unités par ms. */
const [FREIN, ARRET] = [0.996, 0.02];
/** L'élan compte ce que le doigt a fait dans ce temps-là, en ms. */
const DERNIERS = 80;

export class Defile {
  y = $state(0);
  private max = 0;
  private traces: readonly (readonly [t: number, y: number])[] = [];
  private image = 0;

  /** À chaque dessin : ce que fait la liste, et ce qu'on en voit. Rend « y », dans ses bornes. */
  dans(contenu: number, vu: number): number {
    this.max = Math.max(contenu - vu, 0);
    return Math.min(Math.max(this.y, 0), this.max);
  }
  /** Le doigt mène : « y » est où il l'a mise. */
  mener(y: number, t = performance.now()): void {
    cancelAnimationFrame(this.image);
    this.y = Math.min(Math.max(y, 0), this.max);
    this.traces = [...this.traces.filter(([quand]) => t - quand < DERNIERS), [t, this.y]];
  }
  lacher(annule: boolean, t = performance.now()): void {
    const l = this.traces.filter(([quand]) => t - quand < DERNIERS);
    this.traces = [];
    const [[t0, y0] = [t, this.y]] = l;
    if (annule || t - t0 < 8) return;
    this.lancer((this.y - y0) / (t - t0), t);
  }
  /** Revient en haut. */
  recommencer(): void {
    cancelAnimationFrame(this.image);
    this.y = 0;
  }
  private lancer(v: number, avant: number): void {
    if (Math.abs(v) < ARRET) return;
    this.image = requestAnimationFrame((t) => {
      const dt = Math.min(Math.max(t - avant, 0), 50);
      const y = this.y + v * dt;
      this.y = Math.min(Math.max(y, 0), this.max);
      if (this.y === y) this.lancer(v * FREIN ** dt, t);
    });
  }
}
