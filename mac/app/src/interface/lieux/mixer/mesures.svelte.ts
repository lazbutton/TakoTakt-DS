// La plus haute place atteinte par chaque tranche depuis que la lecture est partie : la diode blanche au-dessus du
// niveau. Le niveau lui-même vient d'atelier.niveaux.
//   const cretes = new Cretes(); $effect(() => cretes.ecouter());
import { NOMBRES } from '../../../gen/registre';
import type { MessageDuMoteur } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { SILENCE } from '../../etat/niveaux.svelte';

type Voies = readonly [number, number];
const MUETTES: Voies = [SILENCE, SILENCE];
const TRANCHES = NOMBRES.pistes_ds + 3;

export class Cretes {
  /** Par tranche, gauche et droite, en dB. */
  tenues = $state.raw<readonly Voies[]>([]);
  private jouait = false;

  /** Suit le moteur ; rend de quoi arrêter. */
  ecouter(): () => void {
    const fins = [atelier.magasin.entendre(this.prendre), atelier.magasin.auChangement(() => (this.tenues = []))];
    return () => fins.forEach((f) => f());
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type === 'position') {
      if (m.lecture === 1 && !this.jouait) this.tenues = [];
      this.jouait = m.lecture === 1;
    } else if (m.type === 'niveaux') {
      let bouge = false;
      const suite = Array.from({ length: TRANCHES }, (_, t): Voies => {
        const avant = this.tenues[t] ?? MUETTES;
        const n = m.tranches[t];
        const g = Math.max(avant[0], n?.crete_g ?? SILENCE);
        const d = Math.max(avant[1], n?.crete_d ?? SILENCE);
        bouge ||= g !== avant[0] || d !== avant[1];
        return [g, d];
      });
      if (bouge) this.tenues = suite;
    }
  };

  de(tranche: number): Voies {
    return this.tenues[tranche] ?? MUETTES;
  }
}
