// Ce que REC et CAPTURE changent dans LIVE, quand un bras y joue un motif lancé à la main : ce motif est à des sections du morceau,
// et elles changent toutes. Le haut de LIVE les nomme, le temps qu'on les lise ; un « défaire » les fait taire.
import type { Projet } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { quiChangent } from '../compose/editeur/ecrire';

const LE_TEMPS = 6000;

class Change {
  private x = $state.raw<{ readonly numero: number; readonly sections: readonly number[] } | null>(null);
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  /** Les sections qu'une même prise a changées, dans l'ordre du morceau ; aucune : rien à dire. */
  get sections(): readonly number[] {
    return this.x === null || atelier.aRefaire !== null ? [] : this.x.sections;
  }
  /** Ce bras vient d'être écrit dans un motif, pas dans une section ; « avant » : le morceau d'avant. Rend celles qui changent. */
  ecrit(numero: number, tranche: number, avant: Projet): readonly number[] {
    const siennes = quiChangent(avant, atelier.projet, tranche, null);
    if (siennes.length === 0) return siennes;
    const deja = this.x?.numero === numero ? this.x.sections : [];
    this.x = { numero, sections: [...new Set([...deja, ...siennes])].sort((a, b) => a - b) };
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => (this.x = null), LE_TEMPS);
    return siennes;
  }
}
export const change = new Change();
