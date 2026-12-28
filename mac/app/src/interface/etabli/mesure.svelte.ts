// La place de la page : celle de l'établi à l'écran, marges sûres de l'appareil ôtées. Etabli.svelte la suit ; tout le
// reste la lit, et en tire ses tailles par taille.ts.
import { atelier } from '../etat/atelier.svelte';
import { mesurer, type Fenetre, type Quoi, type Taille } from './taille';

class Mesure {
  largeur = $state(0);
  hauteur = $state(0);
  /** On la tient sous un doigt (un écran tactile, sans souris) : aucune cible sous 44 points. */
  doigt = $state(false);

  get fenetre(): Fenetre {
    return { largeur: this.largeur, hauteur: this.hauteur };
  }
  /** La taille de tout, pour ce qu'il y a sur la page ; les pistes sont celles du morceau. */
  pour(quoi: Omit<Quoi, 'pistes'> = {}): Taille {
    return mesurer(this.fenetre, { doigt: this.doigt, ...quoi, pistes: atelier.places.length });
  }
  /** Suit la taille de cet élément ; rend de quoi arrêter. */
  suivre(element: HTMLElement): () => void {
    // Sans ses marges : sur un téléphone, la page se tient à l'écart de l'encoche et de la barre du bas (etabli.css).
    const lire = (): void => {
      const c = getComputedStyle(element);
      const marge = (...cotes: string[]): number =>
        cotes.reduce((a, x) => a + (parseFloat(c.getPropertyValue(x)) || 0), 0);
      this.largeur = element.clientWidth - marge('padding-left', 'padding-right');
      this.hauteur = element.clientHeight - marge('padding-top', 'padding-bottom');
    };
    lire();
    const yeux = new ResizeObserver(lire);
    yeux.observe(element);
    const sousLeDoigt = matchMedia('(pointer: coarse)');
    const direLeDoigt = (): void => void (this.doigt = sousLeDoigt.matches);
    direLeDoigt();
    sousLeDoigt.addEventListener('change', direLeDoigt);
    return () => {
      yeux.disconnect();
      sousLeDoigt.removeEventListener('change', direLeDoigt);
    };
  }
}

export const mesure = new Mesure();
