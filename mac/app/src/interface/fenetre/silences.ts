// Une note jouée à la main, ou seulement écoutée, sur une piste qui ne s'entend pas : sans un mot, on croirait à une
// panne. La fenêtre le dit une fois, et ne le redit pas tant que la piste n'est pas revenue.
import { TRANCHES } from '../../gen/registre';
import type { MessageDuMoteur } from '../../pont/api';
import type { Atelier } from '../etat/atelier.svelte';
import { uneSeule } from '../etat/vues';
import { FENETRE } from '../textes/fenetre';

export class Silences {
  private readonly dites = new Set<number>();

  constructor(private readonly a: Atelier) {}

  /** Ce que dit le moteur : il redit toute note jouée, par l'app ou par un clavier. */
  readonly prendre = (m: MessageDuMoteur): void => {
    // Pendant l'écoute d'un projet de la carte, ce n'est pas le nôtre qui joue.
    if (m.type !== 'note_jouee' || m.velocite === 0 || this.a.ecoute !== null) return;
    if (this.a.entendues[m.tranche] ?? true) return;
    if (this.dites.has(m.tranche)) return;
    this.dites.add(m.tranche);
    this.a.annoncer(this.raison(m.tranche));
  };

  /** Ces pistes s'entendent : si elles se taisent de nouveau, on le redira. */
  revenues(entendues: readonly boolean[]): void {
    for (const [t, oui] of entendues.entries()) if (oui) this.dites.delete(t);
  }

  private raison(tranche: number): string {
    const T = FENETRE.silences;
    const nom = TRANCHES[tranche]?.nom ?? '';
    if (this.a.parLaScene(tranche) === 'coupe') return T.parLaScene(nom);
    if (this.a.valeur({ tranche, rang: 0, id: 'tranche.muet' }) !== 0) return T.coupee(nom);
    return uneSeule(this.a.projet) ? T.uneAutreSeule(nom) : T.unRetourSeul(nom);
  }
}
