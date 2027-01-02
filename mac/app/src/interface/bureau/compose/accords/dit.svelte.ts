// Ce que vient de faire un geste sur les accords, le temps qu'on le lise : une section qui a désormais les siens, celle qui vient de
// prendre ceux d'une autre, ce qui n'a pas pu se faire. Il se lit à la place du mot HARMONY, et au bas de l'accord ouvert.
// Un « défaire » la rend fausse : elle s'en va avec.
import { atelier } from '../../../etat/atelier.svelte';

const LE_TEMPS = 6000;

class Dit {
  /** « scenes » : celles qu'elle a vues ; elles seules disent quelle suite joue chaque section. */
  private x = $state.raw<{ readonly mot: string; readonly scenes: object } | null>(null);
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  /** Ce qui se dira après, si c'est encore vrai. */
  private apres: { readonly mot: string; readonly vrai: () => boolean } | null = null;

  get mot(): string | null {
    // Sans rien à dire, ne pas lire le morceau : la ligne HARMONY se referait à chaque cran d'un fader.
    const { x } = this;
    return x !== null && x.scenes === atelier.projet.morceau.scenes ? x.mot : null;
  }
  dire(mot: string): void {
    clearTimeout(this.minuterie);
    this.x = { mot, scenes: atelier.projet.morceau.scenes };
    this.minuterie = setTimeout(() => this.passer(), LE_TEMPS);
  }
  /** À la suite de ce qui se dit : ce n'est pas ce que vient de faire le geste, et cela ne le cache pas. « vrai » est relu à ce
   * moment-là : un « défaire » a pu le rendre faux. */
  ensuite(mot: string, vrai: () => boolean): void {
    this.apres = { mot, vrai };
    if (this.mot === null) this.passer();
  }
  private passer(): void {
    const { apres } = this;
    this.apres = null;
    this.x = null;
    if (apres?.vrai() === true) this.dire(apres.mot);
  }
  taire(): void {
    clearTimeout(this.minuterie);
    this.apres = null;
    this.x = null;
  }
}
export const dit = new Dit();
