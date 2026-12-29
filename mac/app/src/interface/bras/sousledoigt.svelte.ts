// Ce que plusieurs doigts règlent à la fois. L'historique ne suit qu'un geste : deux doigts qui bougent ensemble y
// laisseraient un « défaire » à chaque passage de l'un à l'autre. Tant qu'un doigt tient un réglage, on l'entend donc sans
// qu'il soit écrit (atelier.essayer) ; levé, il s'écrit, d'un seul « défaire ».
//
//   sousLeDoigt.ecrire(o, numero)    ce que veut ce geste, depuis le morceau écrit ; null : plus rien (il est revenu)
//   sousLeDoigt.lever()              ceux dont le doigt n'est plus là s'écrivent (ecran.svelte.ts l'appelle à chaque lever)
//   sousLeDoigt.finir()              tous s'écrivent, le doigt encore posé ou non
//   sousLeDoigt.pendant(faire)       autre chose, pendant qu'on en tient : ils ne retombent pas
//
// Un geste qui n'est pas d'un doigt de cet écran s'écrit tout de suite, comme avant (la fenêtre du Mac se sert des mêmes
// lois) ; pendant une prise de REC aussi, qui suit chaque réglage écrit et n'est elle-même qu'un « défaire ».
import { untrack } from 'svelte';

import { ErreurOperation, type Operation, type Projet } from '../../modele';
import { atelier } from '../etat/atelier.svelte';

interface Tenu {
  readonly numero: number;
  readonly operation: Operation;
}

class SousLeDoigt {
  /** Ce geste est-il celui d'un doigt posé ? et : écrit-on tout de suite ? L'écran le dit (poser.ts). */
  tient: (numero: number) => boolean = () => false;
  direct: () => boolean = () => false;
  private tenus: readonly Tenu[] = [];
  /** Ce qu'on entend par nous : un autre essai (un son qu'on parcourt, une idée) n'est pas le nôtre. */
  private essai: Projet | null = null;

  get nombre(): number {
    return this.tenus.length;
  }

  ecrire(o: Operation | null, numero?: number): void {
    if (this.direct()) this.finir();
    if (numero === undefined || !this.tient(numero) || this.direct()) {
      if (o !== null) this.pendant(() => atelier.faire(o, numero));
      return;
    }
    const autres = this.tenus.filter((x) => x.numero !== numero);
    if (o === null && autres.length === this.tenus.length) return;
    this.tenus = o === null ? autres : [...autres, { numero, operation: o }];
    this.essayer();
  }
  lever(): void {
    this.ecrireCeux((x) => !this.tient(x.numero));
  }
  finir(): void {
    this.ecrireCeux(() => true);
  }
  /** Ce qui change le morceau rend l'essai ; ceux qu'on tient reprennent aussitôt, dans le même lot. */
  pendant(faire: () => void): void {
    faire();
    if (this.tenus.length > 0) this.essayer();
  }
  /** Reprend, si un autre chemin (un « défaire », un bras qu'on ôte) a changé le morceau sous nos doigts. */
  suivre(): () => void {
    return $effect.root(() => {
      $effect(() => {
        void atelier.projet;
        untrack(() => {
          if (this.tenus.length > 0 && atelier.essai === null) this.essayer();
        });
      });
    });
  }

  private ecrireCeux(finis: (x: Tenu) => boolean): void {
    const l = this.tenus.filter(finis);
    if (l.length === 0) return;
    this.tenus = this.tenus.filter((x) => !finis(x));
    for (const x of l) this.tenter(() => atelier.faire(x.operation, x.numero));
    if (this.tenus.length > 0) this.essayer();
  }
  private essayer(): void {
    if (this.tenus.length === 0) {
      if (this.essai !== null && atelier.essai === this.essai) atelier.finirEssai();
      this.essai = null;
      return;
    }
    const tous = (): void => {
      const operations = this.tenus.map((x) => x.operation);
      const [une] = operations;
      if (une !== undefined)
        atelier.essayer(operations.length === 1 ? une : { op: 'ensemble', nom: 'réglages', operations });
    };
    if (!this.tenter(tous)) {
      // L'un d'eux vise un bras ou un effet qui n'est plus là : les autres continuent.
      this.tenus = this.tenus.filter((x) => this.tenter(() => atelier.essayer(x.operation)));
      if (this.tenus.length === 0) atelier.finirEssai();
      else tous();
    }
    this.essai = atelier.essai;
  }
  private tenter(faire: () => void): boolean {
    try {
      faire();
      return true;
    } catch (e) {
      if (e instanceof ErreurOperation) return false;
      throw e;
    }
  }
}
export const sousLeDoigt = new SousLeDoigt();
