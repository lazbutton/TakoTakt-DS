// La partie qui tourne (S430) : LOOP garde le morceau sur la scène qui joue, dans toutes les sections ; et à COMPOSE, la
// dernière partie tourne d'elle-même, au lieu d'arrêter la lecture. Le moteur n'a pas de réglage pour cela : une scène
// relancée pendant qu'elle joue repart de son début, au plus tard à la fin de son cycle. On la relance donc à sa
// dernière mesure, à temps pour la suivante, et rien ne saute.
//
//   partieQuiTourne.oui        LOOP est allumé
//   partieQuiTourne.basculer()
//
// Une scène demandée deux fois s'annule : on attend que le moteur ait dit qu'il l'a prise avant d'en redemander une.
import { atelier, type Atelier } from '../etat/atelier.svelte';
import { etabli } from '../etat/etabli.svelte';
import { live, type Moment } from '../etat/live.svelte';

export class PartieQuiTourne {
  oui = $state(false);
  /** Ce qu'on attend du moteur : la scène relancée ; « vue » : il a dit qu'elle est demandée. */
  private attend: { readonly scene: number; readonly mesure: number; vue: boolean } | null = null;

  constructor(
    private readonly a: Pick<Atelier, 'lancerScene' | 'lireLeMorceau'>,
    private readonly moment: () => Moment,
    /** La dernière partie tourne-t-elle d'elle-même ? */
    private readonly aCompose: () => boolean,
  ) {}

  /** Fait-on tourner ce qui joue ? La boucle, lue ailleurs qu'à COMPOSE, reste sur sa scène elle aussi. */
  readonly tourne = $derived.by(() => this.oui || this.moment().quoi === 'boucle');

  /** Ce que le moteur doit tenir à notre place quand la page est figée, l'app derrière (S452, « partie_tenue ») : 1, la
   * partie qui joue ; 2, la dernière seulement ; 0, rien. */
  get aTenir(): number {
    return this.oui ? 1 : this.aCompose() ? 2 : 0;
  }

  basculer(): void {
    const m = this.moment();
    if (m.quoi === 'boucle') {
      // La boucle jouait : le morceau reprend à la même mesure, et ira plus loin.
      this.oui = false;
      this.a.lireLeMorceau(m.scene, m.mesure - 1);
      return;
    }
    this.oui = !this.oui;
    // Elle attendait de repartir : elle n'attend plus.
    if (!this.oui && m.quoi === 'morceau' && m.demandee && m.suivante === m.scene) this.a.lancerScene(m.scene);
  }

  /** À lire dans un effet : chaque fois que le moteur dit où il en est. */
  tenir(): void {
    const m = this.moment();
    const x = this.attend;
    if (m.quoi !== 'morceau') {
      this.attend = null;
      return;
    }
    if (x !== null) {
      if (m.demandee) x.vue = true;
      // Elle est repartie, ou l'on est ailleurs.
      else if (x.vue || m.scene !== x.scene || m.mesure !== x.mesure) this.attend = null;
    }
    const relancer = this.oui || (m.suivante === null && this.aCompose());
    if (!relancer || m.demandee || m.reste > 1 || this.attend !== null) return;
    this.attend = { scene: m.scene, mesure: m.mesure, vue: false };
    this.a.lancerScene(m.scene);
  }
}

export const partieQuiTourne = new PartieQuiTourne(
  atelier,
  () => live.moment,
  () => etabli.section === 'compose',
);
