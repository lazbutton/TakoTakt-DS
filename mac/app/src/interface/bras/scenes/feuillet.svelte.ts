// La page de scènes que montre SCENES : celle de la scène qui joue, tant qu'on n'en a pas tourné une autre ; celle qu'on a
// tournée tient jusqu'à ce que la scène qui joue change de page.
class Feuillet {
  private tourne = $state.raw<{ readonly page: number; readonly suit: number } | null>(null);
  page(suit: number): number {
    return this.tourne?.suit === suit ? this.tourne.page : suit;
  }
  tourner(page: number, suit: number): void {
    this.tourne = { page, suit };
  }
}
export const feuillet = new Feuillet();
