// Ce que montre le téléphone couché : une vue du morceau, en plein écran. Un choix de l'app (localStorage), jamais du morceau.
//
//   couche.choisir('vue-danse')  cette vue
//   couche.suivante()            la vue d'après ; après la dernière, la première
//
// Dans la page d'un iPhone, window.brasCouche est cet objet : les parcours de la coque choisissent par lui.
import { VIEW } from '../../textes/bras-view';

export type Vue = keyof typeof VIEW.vues;
export const VUES = Object.keys(VIEW.vues) as readonly Vue[];
const CLE = 'bras.vue';
/** Couché, on pouvait choisir l'établi à la place du spectacle (S533) ; l'iPhone ne le pose plus. */
const D_AVANT = 'bras.couche';

const estUneVue = (v: string | null): v is Vue => VUES.some((x) => x === v);
function lue(): Vue {
  try {
    if (typeof localStorage === 'undefined') return 'vue-chef';
    localStorage.removeItem(D_AVANT);
    const v = localStorage.getItem(CLE);
    return estUneVue(v) ? v : 'vue-chef';
  } catch {
    return 'vue-chef';
  }
}

export class Couche {
  private choisie = $state<Vue>(lue());

  get vue(): Vue {
    return this.choisie;
  }
  choisir(vue: Vue): void {
    this.choisie = vue;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(CLE, vue);
    } catch (e) {
      console.warn(`${CLE} : ${String(e)}`);
    }
  }
  suivante(): void {
    this.choisir(VUES[(VUES.indexOf(this.choisie) + 1) % VUES.length] ?? 'vue-chef');
  }
}
export const couche = new Couche();
