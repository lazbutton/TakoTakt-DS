// ASK TAKO (S434), sans écran : ce qu'on demande à l'app pour la piste choisie. Une idée, une variation, le double, et
// défaire. Les trois premières passent par l'oreille (modele/oreille/) et rien ne s'écrit : la grille les montre en
// pointillé et les fait entendre, avec KEEP et BACK. Le quatrième rend ce qui est proposé, sinon défait le dernier
// geste, quel qu'il soit.
import { oreille, type Projet } from '../../../../../modele';
import type { Atelier } from '../../../../etat/atelier.svelte';
import type { EnAttente, Proposee } from '../attente.svelte';

/** Dans l'ordre de la colonne. */
export const DEMANDES = ['idees', 'varier', 'doubler', 'defaire'] as const;
export type Demande = (typeof DEMANDES)[number];

/** Ce qu'il faut de la grille : montrer une proposition, la rendre. */
export interface GrilleQuiPropose {
  /** Le morceau, la piste lue comme elle se joue : ce qu'on demande porte sur ce qu'on voit. */
  readonly phrase: Projet;
  proposer(x: Proposee): void;
  revenir(): void;
}

const auHasard = (): number => Math.floor(Math.random() * 1e6);

export class Demandes {
  /** Les deux dés de la dernière variation. */
  des = $state.raw<readonly [number, number]>([5, 3]);
  /** Quand chacune a été faite, à la montre de la page, en secondes : son dessin se joue une fois depuis là. */
  faites = $state.raw<Readonly<Partial<Record<Demande, number>>>>({});

  constructor(
    private readonly a: Atelier,
    private readonly grille: GrilleQuiPropose,
    private readonly attente: Pick<EnAttente, 'la'>,
    private readonly graine: () => number = auHasard,
  ) {}

  /** Ce que l'app répondrait ; null : rien (une piste sans note ne se varie pas, un kit ne se double pas). Toujours sur
   * le morceau, jamais sur ce qu'on essaie : une demande prend la place de la précédente. */
  private reponse(quoi: Exclude<Demande, 'defaire'>, graine: number): Proposee | null {
    const [p, t]: [Projet, number] = [this.grille.phrase, this.a.piste];
    switch (quoi) {
      case 'idees':
        return oreille.idee(p, t, graine);
      case 'varier':
        return oreille.varier(p, t, graine);
      case 'doubler':
        return oreille.doubler(p, t);
    }
  }

  /** Celles qui feraient quelque chose maintenant : les autres sont éteintes. */
  readonly possibles = $derived.by((): readonly Demande[] =>
    DEMANDES.filter((quoi) =>
      quoi === 'defaire' ? this.attente.la || this.a.aAnnuler !== null : this.reponse(quoi, 0) !== null,
    ),
  );

  /** Fait cette demande ; faux : il n'y avait rien à faire. */
  demander(quoi: Demande): boolean {
    if (!this.possibles.includes(quoi)) return false;
    if (quoi === 'defaire') {
      // ⌘Z défait le dernier geste, même devant une proposition : ici, c'est elle qui s'en va d'abord.
      if (this.attente.la) this.grille.revenir();
      else this.a.annuler();
    } else {
      const graine = this.graine();
      const x = this.reponse(quoi, graine);
      if (x === null) return false;
      if (quoi === 'varier') this.des = oreille.des(graine);
      this.grille.proposer(x);
    }
    this.faites = { ...this.faites, [quoi]: performance.now() / 1000 };
    return true;
  }
}
