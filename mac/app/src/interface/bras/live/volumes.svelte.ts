// Les volumes sous plusieurs doigts. L'historique ne sait suivre qu'un geste à la fois : huit doigts qui bougent ensemble y
// laisseraient un « défaire » à chaque passage de l'un à l'autre. Tant qu'un doigt tient un volume, on l'entend donc sans
// qu'il soit écrit (atelier.essayer) ; levé, il s'écrit, d'un seul « défaire ».
//
//   volumes.prendre(tranche, numero, y)       le doigt se pose : rien ne bouge
//   volumes.mener(numero, y, course)          il monte ou descend ; « course » : la hauteur d'un bout à l'autre
//   volumes.lever(reste)                      ceux dont le doigt n'est plus là s'écrivent
//   volumes.place(tranche)                    où il en est, de 0 à 1, tenu ou non
//   volumes.pendant(faire)                    autre chose, pendant qu'on en tient : ils ne retombent pas
import { deNorme, reglage } from '../../../gen/registre';
import type { Operation } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { leVolume, reglerLeVolume } from '../gestes';

const VOLUME = reglage('tranche.volume');
/** Ce qu'un doigt tremble avant de prendre le volume, en unités : le toucher seul n'écrit rien. */
const TREMBLE = 3;

interface Tenu {
  readonly tranche: number;
  readonly numero: number;
  /** D'où l'on compte : la hauteur du doigt, et la place qu'avait le volume. */
  readonly y0: number;
  readonly v0: number;
  readonly v: number;
  readonly parti: boolean;
}
/** Ce que vaut cette place, en dB, au dixième : comme « reglerLeVolume ». */
export const enDb = (place: number): number => Math.round(deNorme(VOLUME, place) * 10) / 10;

class Volumes {
  private tenus = $state.raw<readonly Tenu[]>([]);
  private prevu = false;

  place(tranche: number): number {
    return this.tenus.find((x) => x.tranche === tranche)?.v ?? leVolume(tranche);
  }
  get nombre(): number {
    return this.tenus.length;
  }
  prendre(tranche: number, numero: number, y: number): void {
    if (this.tenus.some((x) => x.tranche === tranche)) return;
    const v = leVolume(tranche);
    this.tenus = [...this.tenus, { tranche, numero, y0: y, v0: v, v, parti: false }];
  }
  mener(numero: number, y: number, course: number): void {
    const x = this.tenus.find((q) => q.numero === numero);
    if (x === undefined) return;
    // Il part d'où il était : ce que le doigt a tremblé ne le fait pas sauter.
    const parti = x.parti || Math.abs(y - x.y0) > TREMBLE;
    if (!parti) return;
    const y0 = x.parti ? x.y0 : x.y0 + Math.sign(y - x.y0) * TREMBLE;
    const v = Math.min(Math.max(x.v0 + (y0 - y) / course, 0), 1);
    this.tenus = this.tenus.map((q) => (q === x ? { ...x, y0, v, parti } : q));
    this.bientot();
  }
  lever(reste: (numero: number) => boolean): void {
    const finis = this.tenus.filter((x) => !reste(x.numero));
    if (finis.length === 0) return;
    this.tenus = this.tenus.filter((x) => reste(x.numero));
    for (const x of finis) if (x.parti && atelier.places.includes(x.tranche)) reglerLeVolume(x.tranche, x.v, x.numero);
    this.essayer();
  }
  /** Tout s'écrit, le doigt encore posé ou non. */
  finir(): void {
    this.lever(() => false);
  }
  /** Fait une autre chose au morceau : elle rend le projet tel qu'il est écrit, et ceux qu'on tient reprennent aussitôt,
   * dans le même lot. */
  pendant(faire: () => void): void {
    faire();
    this.essayer();
  }

  /** Une fois par image, combien qu'il y ait de doigts. */
  private bientot(): void {
    if (this.prevu) return;
    this.prevu = true;
    const plusTard = typeof requestAnimationFrame === 'undefined' ? queueMicrotask : requestAnimationFrame;
    plusTard(() => {
      this.prevu = false;
      this.essayer();
    });
  }
  private essayer(): void {
    const operations = this.tenus
      .filter((x) => x.parti && atelier.places.includes(x.tranche))
      .map((x): Operation => ({
        op: 'regler',
        adresse: { tranche: x.tranche, rang: 0, id: VOLUME.id },
        valeur: enDb(x.v),
      }));
    if (operations.length > 0) atelier.essayer({ op: 'ensemble', nom: 'volume', operations });
  }
}
export const volumes = new Volumes();
