// Un état d'écran qui s'enregistre avec le projet (une page, une vue, ce qu'on voit derrière) : il ne s'annule pas,
// et ne dit pas le projet modifié. Il se relit du fichier, donc de n'importe quoi : ce qui ne va pas vaut le défaut.
//   const vue = new Garde('modulation.vue', 0, parmi(2));
//   vue.v      à lire dans un $derived ou dans la page ; vue.v = 1 le change.
import type { Json } from '../../modele';
import { atelier } from './atelier.svelte';

export class Garde<T extends Json> {
  constructor(
    /** « écran.quoi » : deux écrans n'ont jamais la même. */
    private readonly cle: string,
    private readonly defaut: T,
    private readonly valide: (v: Json) => v is T,
  ) {}
  get v(): T {
    const lu = atelier.ecran[this.cle];
    return lu !== undefined && this.valide(lu) ? lu : this.defaut;
  }
  set v(valeur: T) {
    atelier.noterEcran(this.cle, valeur);
  }
}

/** Un rang, de 0 à n − 1. */
export const parmi =
  (n: number) =>
  (v: Json): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n;
