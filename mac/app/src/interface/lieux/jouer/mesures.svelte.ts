// Les niveaux que Jouer montre et que l'atelier ne lisse pas : ceux des fûts, qui redescendent comme ceux des pistes,
// et la plus haute place atteinte par chaque voie du général depuis que la lecture est partie.
//   const mesures = new Mesures(); $effect(() => mesures.ecouter());
import type { MessageDuMoteur } from '../../../pont/api';
import { atelier } from '../../etat/atelier.svelte';
import { Niveaux, placeDuNiveau, SILENCE } from '../../etat/niveaux.svelte';
import type { Colonne } from './colonnes';

const GENERAL = 7;
type Voies = readonly [number, number];
const MUETTES: Voies = [SILENCE, SILENCE];

export class Mesures {
  /** Les crêtes tenues du général, à gauche et à droite, en dB. */
  cretes = $state.raw<Voies>(MUETTES);
  private readonly futs = new Niveaux();
  private jouait = false;

  /** Suit le moteur ; rend de quoi arrêter. */
  ecouter(): () => void {
    const fins = [
      atelier.magasin.entendre(this.prendre),
      atelier.magasin.auChangement(() => {
        this.futs.eteindre();
        this.cretes = MUETTES;
      }),
    ];
    return () => fins.forEach((f) => f());
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type === 'position') {
      if (m.lecture === 1 && !this.jouait) this.cretes = MUETTES;
      this.jouait = m.lecture === 1;
    } else if (m.type === 'niveaux') {
      this.futs.prendre({
        ...m,
        tranches: m.futs.map((db) => ({ crete_g: db, crete_d: db, rms_g: db, rms_d: db })),
      });
      const g = m.tranches[GENERAL];
      if (g !== undefined) this.cretes = [Math.max(this.cretes[0], g.crete_g), Math.max(this.cretes[1], g.crete_d)];
    }
  };

  /** Le niveau d'une colonne, de 0 à 1 sur ses diodes. */
  de(c: Colonne): number {
    const voies = c.fut === null ? atelier.niveaux.tranches[c.piste] : this.futs.tranches[c.fut];
    return placeDuNiveau(Math.max(...(voies ?? MUETTES)));
  }
  /** Les deux voies du général : leur niveau, et leur crête. */
  get general(): readonly { niveau: number; crete: number }[] {
    const voies = atelier.niveaux.tranches[GENERAL] ?? MUETTES;
    return ([0, 1] as const).map((v) => ({ niveau: placeDuNiveau(voies[v]), crete: placeDuNiveau(this.cretes[v]) }));
  }
}
