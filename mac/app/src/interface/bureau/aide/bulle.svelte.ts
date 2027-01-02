// La bulle : une demi-seconde sans bouger sur une cible, et sa phrase se montre à côté. Elle s'en va au premier geste (un
// clic, un cran de molette, une touche) et n'y revient pas tant que la souris n'en est pas sortie ; ou quand la souris passe
// ailleurs. Elle ne se touche pas : ce qu'elle couvre se clique comme si elle n'était pas là.
import type { Boite } from '../place';
import type { Cible, Point } from '../souris';
import { menu } from './menu.svelte';
import { phraseDe } from './ici';

/** En millisecondes ; en unités, ce qu'une main posée peut trembler. */
export const ATTENTE = 500;
const TREMBLE = 2;

export interface Montree {
  readonly nom: string;
  readonly dit: string;
  /** Ce qu'elle explique, et où était la souris. */
  readonly de: Boite;
  readonly ou: Point;
}

class Bulle {
  montree = $state.raw<Montree | null>(null);
  /** Où est la souris, et sur quoi ; « muette » : on vient d'y agir. */
  private ou: Point | null = null;
  private nom: string | null = null;
  private muette = false;
  private attend: ReturnType<typeof setTimeout> | undefined;

  /** La souris est sur « q », en « p » ; null : sur rien, ou hors de la fenêtre. Rappelée à chaque image : ce qui vient sous
   * une souris immobile ne dit rien, il faut qu'elle bouge. */
  survoler(q: Cible | null, p: Point | null): void {
    const bouge = p !== null && (this.ou === null || Math.hypot(p.x - this.ou.x, p.y - this.ou.y) > TREMBLE);
    if (bouge || p === null) this.ou = p;
    const la = q === null || p === null || menu.ouvert !== null ? null : q;
    if (la?.nom !== this.nom) {
      this.nom = la?.nom ?? null;
      this.muette = false;
      this.ranger();
    }
    if (la === null || p === null || !bouge || this.muette || this.montree !== null) return;
    clearTimeout(this.attend);
    this.attend = setTimeout(() => this.montrer(la, p), ATTENTE);
  }
  /** On agit. */
  geste(): void {
    this.muette = true;
    this.ranger();
  }
  private montrer(q: Cible, ou: Point): void {
    const dit = phraseDe(q.nom);
    if (dit !== null) this.montree = { nom: q.nom, dit, de: { x: q.x, y: q.y, l: q.l, h: q.h }, ou };
  }
  private ranger(): void {
    clearTimeout(this.attend);
    if (this.montree !== null) this.montree = null;
  }
}
export const bulle = new Bulle();
