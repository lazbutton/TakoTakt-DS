// Un mot qui passe au bout de la ligne : pourquoi rien ne s'est proposé. Il s'en va seul.
const RESTE = 2600;

class Dit {
  mot = $state.raw<string | null>(null);
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  dire(mot: string | null): void {
    clearTimeout(this.minuterie);
    this.mot = mot;
    if (mot !== null) this.minuterie = setTimeout(() => (this.mot = null), RESTE);
  }
}
export const dit = new Dit();
