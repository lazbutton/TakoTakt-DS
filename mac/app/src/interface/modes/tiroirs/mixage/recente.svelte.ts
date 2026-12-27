// L'intensité de la dernière minute, pour la courbe du général quand c'est la boucle qui joue : la courbe de Mixer
// (modes/tiroirs/mixage/pieces/trace.svelte.ts) se range le long du morceau, et la boucle n'y avance pas. Elle n'écoute que le temps où
// le volet est ouvert.
//   const recente = new Recente(); $effect(() => recente.ecouter());
import type { MessageDuMoteur } from '../../../../pont/api';
import { atelier } from '../../../etat/atelier.svelte';
import { SILENCE } from '../../../etat/niveaux.svelte';
import { CASES } from './pieces/courbe';
import { ajouterALaMinute, NIVEAUX_PAR_CASE } from './mesures';

const VIDE: readonly (number | null)[] = Array.from({ length: CASES }, () => null);

export class Recente {
  /** Une intensité par demi-seconde de lecture, en LUFS, la plus ancienne d'abord ; null : pas encore jouée. */
  mesures = $state.raw(VIDE);
  private combien = 0;
  private recus = 0;

  /** Suit le moteur ; rend de quoi arrêter. */
  ecouter(): () => void {
    const fins = [atelier.magasin.entendre(this.prendre), atelier.magasin.auChangement(() => this.vider())];
    return () => fins.forEach((f) => f());
  }

  private vider(): void {
    this.mesures = VIDE;
    this.combien = this.recus = 0;
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type !== 'niveaux' || !atelier.joue) return;
    this.recus = (this.recus + 1) % NIVEAUX_PAR_CASE;
    if (this.recus !== 0) return;
    this.mesures = ajouterALaMinute(this.mesures, this.combien, m.intensite <= SILENCE ? null : m.intensite);
    this.combien++;
  };
}
