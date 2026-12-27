// L'intensité au fil du morceau, telle qu'elle a été mesurée pendant qu'il jouait : elle reste après l'arrêt, et se
// trace aussi quand on lit le morceau ailleurs (un seul abonné, posé au démarrage : les lieux sont importés d'un coup).
// Une lecture reprise du début, ou un autre morceau, repart d'une courbe vide.
import type { MessageDuMoteur } from '../../../../../pont/api';
import { atelier } from '../../../../etat/atelier.svelte';
import { mesuresDuMorceau } from '../../../../etat/live.svelte';
import { SILENCE } from '../../../../etat/niveaux.svelte';
import { CASES, caseDe, placeDans } from './courbe';

const VIDE: readonly (number | null)[] = Array.from({ length: CASES }, () => null);

class Trace {
  /** Une intensité par case du morceau, en LUFS ; null : pas encore jouée. */
  mesures = $state.raw<readonly (number | null)[]>(VIDE);
  /** De 0 à 1 : où le morceau en est ; null : il ne joue pas. */
  place = $state<number | null>(null);

  private cle = '';

  /** Suit le moteur ; rend de quoi arrêter. */
  brancher(): () => void {
    const fins = [atelier.magasin.entendre(this.prendre), atelier.magasin.auChangement(() => this.vider())];
    return () => fins.forEach((f) => f());
  }

  vider(): void {
    this.mesures = VIDE;
    this.place = null;
  }

  private readonly prendre = (m: MessageDuMoteur): void => {
    if (m.type === 'deroule' && m.lecture !== 1) this.place = null;
    if (m.type !== 'niveaux') return;
    const d = atelier.joueLeMorceau ? atelier.deroule : null;
    const place = d === null ? null : placeDans(atelier.projet, d);
    if (place === null) {
      this.place = null;
      return;
    }
    const cle = `${atelier.fichier?.chemin ?? ''}|${atelier.projet.nom}|${mesuresDuMorceau(atelier.projet)}`;
    if (cle !== this.cle || (this.place === null && place < 1 / CASES)) {
      this.mesures = VIDE;
      this.cle = cle;
    }
    this.place = place;
    const i = caseDe(place);
    const v = m.intensite <= SILENCE ? null : m.intensite;
    if (this.mesures[i] === v) return;
    this.mesures = this.mesures.map((x, k) => (k === i ? v : x));
  };
}

export const trace = new Trace();
trace.brancher();
