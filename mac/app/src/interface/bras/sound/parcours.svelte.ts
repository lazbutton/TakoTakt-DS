// La famille et la page que montre la liste des sons : celles du son du bras, tant qu'on n'est pas allé ailleurs. On y
// revient dès que le son ou le bras change.
import { aUnKit } from '../../../modele';
import { atelier } from '../../etat/atelier.svelte';
import { kitDeLaPiste } from '../../etabli/sections/sound/etapes/kit/gestes.svelte';
import { auCiel, sonsDe } from '../../etabli/sections/sound/ciel';
import { pageDuRang } from './sons';

interface Ou {
  readonly famille: number;
  readonly page: number;
}
class Parcours {
  private alle = $state.raw<(Ou & { readonly cle: string }) | null>(null);

  private get cle(): string {
    return `${atelier.piste} ${atelier.projet.pistes[atelier.piste]?.son.origine ?? ''}`;
  }
  get ou(): Ou {
    if (this.alle?.cle === this.cle) return this.alle;
    if (aUnKit(atelier.projet, atelier.piste)) {
      const kit = kitDeLaPiste();
      return { famille: 0, page: pageDuRang(sonsDe('kits').findIndex((e) => e.son.id === kit)) };
    }
    const { famille, rang } = auCiel(atelier.projet, atelier.piste);
    return { famille, page: pageDuRang(rang) };
  }
  aller(famille: number, page: number): void {
    this.alle = { famille, page, cle: this.cle };
  }
}
export const parcours = new Parcours();
