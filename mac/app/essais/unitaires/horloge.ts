// Une horloge que l'essai fait avancer : rien n'y dépend de la charge de la machine.
import type { Horloge } from '../../src/pont/regroupeur';

export class FausseHorloge implements Horloge {
  /** De combien les minuteries sonnent en avance (celles de Node le font d'un rien). */
  avance = 0;
  private t = 0;
  private taches: { quand: number; faire: () => void }[] = [];

  maintenant(): number {
    return this.t;
  }
  bientot(faire: () => void): void {
    this.taches.push({ quand: this.t, faire });
  }
  plusTard(ms: number, faire: () => void): void {
    this.taches.push({ quand: this.t + Math.max(ms - this.avance, 0.5), faire });
  }
  /** Fait passer « ms » millisecondes, et tout ce qui devait arriver pendant. */
  avancer(ms: number): void {
    const fin = this.t + ms;
    for (;;) {
      const suivante = this.taches.filter((x) => x.quand <= fin).sort((a, b) => a.quand - b.quand)[0];
      if (suivante === undefined) break;
      this.taches.splice(this.taches.indexOf(suivante), 1);
      this.t = Math.max(this.t, suivante.quand);
      suivante.faire();
    }
    this.t = fin;
  }
}
