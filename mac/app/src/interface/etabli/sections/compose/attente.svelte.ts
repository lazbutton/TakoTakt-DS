// Ce que l'app propose pour la piste, et qu'on entend sans qu'il soit écrit : une idée, une variation, une réponse, ou
// ce qu'on vient de jouer sur les touches. La grille le montre en pointillé, avec BACK et KEEP.
//
//   enAttente.entendre(x)     x : une proposition de l'oreille (modele/oreille/) ; une autre à la place de la précédente
//   enAttente.la              il y en a une, pour la piste choisie
//   enAttente.garder()        elle s'écrit, d'une annulation
//   enAttente.revenir()       le morceau d'avant revient
//
// ASK TAKO (S434) passe par ici aussi : la grille n'a rien d'autre à savoir.
import type { Operation, Projet } from '../../../../modele';
import { atelier, type Atelier } from '../../../etat/atelier.svelte';

export interface Proposee {
  readonly tranche: number;
  readonly operation: Operation;
}

export class EnAttente {
  /** « essai » : le projet qu'on entend. Un autre essai (un son qu'on écoute) n'est pas le nôtre. */
  private x = $state.raw<(Proposee & { readonly essai: Projet }) | null>(null);

  constructor(private readonly a: Atelier) {}

  /** Celle qu'on entend ; null : aucune, ou le morceau a changé depuis. */
  readonly ici = $derived.by(() => (this.x !== null && this.x.essai === this.a.essai ? this.x : null));
  /** Y en a-t-il une pour la piste choisie ? */
  readonly la = $derived.by(() => this.ici !== null && this.ici.tranche === this.a.piste);

  entendre({ tranche, operation }: Proposee): void {
    this.a.essayer(operation);
    const { essai } = this.a;
    this.x = essai === null ? null : { tranche, operation, essai };
  }
  garder(): void {
    const x = this.ici;
    this.x = null;
    if (x !== null) this.a.faire(x.operation);
  }
  revenir(): void {
    const x = this.ici;
    this.x = null;
    if (x !== null) this.a.finirEssai();
  }
}

export const enAttente = new EnAttente(atelier);
