// La note d'un pas qu'on pose d'un pad, à l'arrêt : on l'entend, comme à la souris. En lecture, la boucle la joue à son
// tour. Une à la fois.
import type { Horloge } from '../../../pont/regroupeur';
import { atelier } from '../atelier.svelte';

/** Ce qu'elle dure (ms). */
const DUREE = 220;

/** Ce qui sonne : des notes, ou un fût. */
export interface Son {
  readonly tranche: number;
  readonly notes: readonly number[];
  readonly fut: number | null;
}

export class Apercu {
  private sonne: Son | null = null;
  constructor(private readonly horloge: Horloge) {}

  donner(son: Son, force: number): void {
    if (atelier.joue || atelier.ecoute !== null) return;
    this.lacher();
    if (son.fut !== null) atelier.jeu.frapper(son.tranche, son.fut, force);
    for (const n of son.notes) atelier.jeu.jouer(son.tranche, n, force);
    this.sonne = son;
    this.horloge.plusTard(DUREE, () => {
      if (this.sonne === son) this.lacher();
    });
  }
  lacher(): void {
    const son = this.sonne;
    this.sonne = null;
    if (son === null) return;
    if (son.fut !== null) atelier.jeu.lever(son.fut);
    for (const n of son.notes) atelier.jeu.relacher(n);
  }
}
