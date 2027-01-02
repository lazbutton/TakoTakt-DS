// Ce que vient de faire un geste sur les accords, le temps qu'on le lise : une section qui a désormais les siens, celle qui vient de
// prendre ceux d'une autre, ce qui n'a pas pu se faire. Il se lit à la place du mot HARMONY, et au bas de l'accord ouvert.
const LE_TEMPS = 6000;

class Dit {
  private x = $state.raw<string | null>(null);
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  get mot(): string | null {
    return this.x;
  }
  dire(mot: string): void {
    clearTimeout(this.minuterie);
    this.x = mot;
    this.minuterie = setTimeout(() => (this.x = null), LE_TEMPS);
  }
  taire(): void {
    clearTimeout(this.minuterie);
    this.x = null;
  }
}
export const dit = new Dit();
