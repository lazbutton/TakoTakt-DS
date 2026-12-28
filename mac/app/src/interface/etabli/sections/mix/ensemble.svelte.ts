// ALL : tous les volumes à la fois. Chacun part de ce qu'il était quand le geste a commencé, donc une piste qui touche le
// bout de sa course reprend son écart en revenant ; une piste au silence y reste. Un geste, une annulation.
import { borner, reglage } from '../../../../gen/registre';
import type { Operation } from '../../../../modele';
import { atelier } from '../../../etat/atelier.svelte';
import type { MoletteLibre } from '../../brique';

const VOLUME = reglage('tranche.volume');
/** Ce que vaut un cran, et jusqu'où va le geste, en dB. */
const CRAN = 0.25;
const COURSE = 12;
/** Après ce temps sans tourner, le dessin n'écrit plus le décalage, en millisecondes. */
const RESTE = 600;

export class Ensemble implements MoletteLibre {
  /** De combien ce geste a bougé les volumes, en dB entiers ; 0 : aucun geste. */
  decalage = $state(0);
  private geste = NaN;
  private de = 0;
  private depart: readonly (readonly [tranche: number, volume: number])[] = [];
  private fin: ReturnType<typeof setTimeout> | undefined;

  readonly tourner = (crans: number, geste: number): void => {
    if (geste !== this.geste) {
      this.geste = geste;
      this.de = 0;
      this.depart = atelier.places.map((tranche) => [tranche, atelier.valeur({ tranche, rang: 0, id: VOLUME.id })]);
    }
    this.de = Math.min(Math.max(this.de + crans * CRAN, -COURSE), COURSE);
    const operations = this.depart.map(([tranche, v]): Operation => ({
      op: 'regler',
      adresse: { tranche, rang: 0, id: VOLUME.id },
      valeur: v <= VOLUME.min ? v : borner(VOLUME, v + this.de),
    }));
    atelier.faire({ op: 'ensemble', nom: 'tous les volumes', operations }, geste);
    this.decalage = Math.round(this.de);
    clearTimeout(this.fin);
    this.fin = setTimeout(() => (this.decalage = 0), RESTE);
  };
}
