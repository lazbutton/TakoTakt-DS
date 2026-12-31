// La page de scènes que montre SCENES : celle de la scène qui joue, tant qu'on n'en a pas tourné une autre ; celle qu'on a
// tournée tient jusqu'à ce que la scène qui joue change de page.
import { nombreDeScenes } from '../../modes/zones/scenes/matrice/gestes';
import { plein } from './ecrire.svelte';
import { laScene } from './jeu.svelte';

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

/** Les scènes de huit en huit (les huit lignes de l'APC mini et de LIVE, sur le Mac) : la première de la page qu'on
 * montre. Une page de plus s'ouvre quand la dernière est pleine et qu'il reste une place. */
export function premiereDesHuit(): number {
  return HUIT * Math.min(feuillet.page(Math.floor(laScene() / HUIT)), pagesDeHuit() - 1);
}
export const pagesDeHuit = (): number => Math.ceil((nombreDeScenes() + (plein() ? 0 : 1)) / HUIT);
export const HUIT = 8;
