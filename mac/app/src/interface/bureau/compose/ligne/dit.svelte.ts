// Un mot qui passe au bout de la ligne : pourquoi rien ne s'est proposé. Il s'en va seul, ou dès qu'on regarde un autre bras, une
// autre section : il ne parlait que de ceux-là.
import { atelier } from '../../../etat/atelier.svelte';
import { compose } from '../etat.svelte';

const RESTE = 2600;
const ou = (): string => `${atelier.piste} ${compose.section}`;

class Dit {
  private x = $state.raw<{ readonly mot: string; readonly ou: string } | null>(null);
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  readonly mot = $derived.by(() => (this.x !== null && this.x.ou === ou() ? this.x.mot : null));
  dire(mot: string | null): void {
    clearTimeout(this.minuterie);
    this.x = mot === null ? null : { mot, ou: ou() };
    if (mot !== null) this.minuterie = setTimeout(() => (this.x = null), RESTE);
  }
}
export const dit = new Dit();
