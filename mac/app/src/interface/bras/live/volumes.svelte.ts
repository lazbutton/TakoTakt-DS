// Les curseurs de MIX sous plusieurs doigts : chacun se prend où il est. Ce qu'ils règlent s'entend sans être écrit tant
// qu'on les tient, et s'écrit au lever, un « défaire » chacun (../sousledoigt.svelte.ts).
//
//   volumes.prendre(tranche, numero, y)       le doigt se pose : rien ne bouge
//   volumes.mener(numero, y, course)          il monte ou descend ; « course » : la hauteur d'un bout à l'autre
//   volumes.lever(reste)                      ceux dont le doigt n'est plus là lâchent leur curseur
//   volumes.pendant(faire)                    autre chose, pendant qu'on en tient : ils ne retombent pas
import { deNorme, reglage } from '../../../gen/registre';
import { leVolume, reglerLeVolume } from '../gestes';
import { sousLeDoigt } from '../sousledoigt.svelte';

const VOLUME = reglage('tranche.volume');
/** Ce qu'un doigt tremble avant de prendre le volume, en unités : le toucher seul n'écrit rien. */
const TREMBLE = 3;

interface Tenu {
  readonly tranche: number;
  readonly numero: number;
  /** D'où l'on compte : la hauteur du doigt, et la place qu'avait le volume. */
  y0: number;
  readonly v0: number;
  parti: boolean;
}
/** Ce que vaut cette place, en dB, au dixième : comme « reglerLeVolume ». */
export const enDb = (place: number): number => Math.round(deNorme(VOLUME, place) * 10) / 10;

class Volumes {
  private tenus: readonly Tenu[] = [];

  prendre(tranche: number, numero: number, y: number): void {
    if (this.tenus.some((x) => x.tranche === tranche)) return;
    this.tenus = [...this.tenus, { tranche, numero, y0: y, v0: leVolume(tranche), parti: false }];
  }
  mener(numero: number, y: number, course: number): void {
    const x = this.tenus.find((q) => q.numero === numero);
    if (x === undefined) return;
    if (!x.parti) {
      if (Math.abs(y - x.y0) <= TREMBLE) return;
      // Il part d'où il était : ce que le doigt a tremblé ne le fait pas sauter.
      x.parti = true;
      x.y0 += Math.sign(y - x.y0) * TREMBLE;
    }
    reglerLeVolume(x.tranche, x.v0 + (x.y0 - y) / course, numero);
  }
  lever(reste: (numero: number) => boolean): void {
    this.tenus = this.tenus.filter((x) => reste(x.numero));
  }
  finir(): void {
    this.tenus = [];
    sousLeDoigt.finir();
  }
  pendant(faire: () => void): void {
    sousLeDoigt.pendant(faire);
  }
}
export const volumes = new Volumes();
