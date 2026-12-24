// Ce qu'une main mène en ce moment : un fader de l'APC, une molette du MiniLab. Ni l'un ni l'autre ne dit qu'on le
// lâche : il l'est quand il n'a plus bougé depuis REPOS, le temps après lequel il commence une autre annulation.
import type { Horloge } from '../../../pont/regroupeur';
import { REPOS } from './gestes';

export class Menes {
  private readonly quand = new Map<number, number>();

  /** « dire » : appelé avec ceux qu'on tient, du premier pris au dernier, chaque fois que cela change. */
  constructor(
    private readonly horloge: Horloge,
    private readonly dire: (tenus: readonly number[]) => void,
  ) {}

  bouger(k: number): void {
    const neuf = !this.quand.has(k);
    this.quand.set(k, this.horloge.maintenant());
    if (!neuf) return;
    this.attendre(k, REPOS);
    this.dire([...this.quand.keys()]);
  }
  /** Tous lâchés : l'appareil s'en va. */
  oublier(): void {
    if (this.quand.size === 0) return;
    this.quand.clear();
    this.dire([]);
  }

  private attendre(k: number, ms: number): void {
    this.horloge.plusTard(ms, () => {
      const quand = this.quand.get(k);
      if (quand === undefined) return;
      const reste = quand + REPOS - this.horloge.maintenant();
      if (reste > 0) {
        this.attendre(k, Math.ceil(reste));
        return;
      }
      this.quand.delete(k);
      this.dire([...this.quand.keys()]);
    });
  }
}
