// Défaire et refaire, sur l'établi : les deux flèches du haut, ⌘Z et ⇧⌘Z. Un seul fil pour le morceau et pour les sons,
// celui de l'app (atelier.annuler, atelier.refaire), avec la règle de la maquette en plus : pendant que l'app propose
// quelque chose (une idée, une variation, un son qu'on écoute : atelier.essai), défaire retire ce qui est proposé, et
// rien d'autre. Le geste d'avant attend le coup suivant. « atelier.annuler », lui, finit l'essai et défait d'un même
// coup : c'est ce que veut la fenêtre du Mac, où rien ne reste proposé à l'écran ; ici la proposition se voit (des
// notes en pointillé), et la perdre avec le geste d'avant en ôtait deux pour un.
import { atelier, type Atelier } from '../etat/atelier.svelte';

export class Annulation {
  constructor(
    private readonly a: Pick<Atelier, 'essai' | 'aAnnuler' | 'aRefaire' | 'annuler' | 'refaire' | 'finirEssai'>,
  ) {}

  /** Y a-t-il à défaire ? Ce que l'app propose compte : la flèche est allumée. */
  get aDefaire(): boolean {
    return this.a.essai !== null || this.a.aAnnuler !== null;
  }
  /** Y a-t-il à refaire ? Pas pendant une proposition : la flèche ne paraît pas. */
  get aRefaire(): boolean {
    return this.a.essai === null && this.a.aRefaire !== null;
  }
  /** Retire ce qui est proposé ; sinon défait le dernier geste. */
  defaire(): void {
    if (this.a.essai !== null) this.a.finirEssai();
    else this.a.annuler();
  }
  /** Refait le geste défait ; pendant une proposition, rien : elle se garde ou se rend d'abord. */
  refaire(): void {
    if (this.a.essai === null) this.a.refaire();
  }
}

export const annulation = new Annulation(atelier);
