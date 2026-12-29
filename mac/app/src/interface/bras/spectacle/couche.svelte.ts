// Ce que montre le téléphone couché : le spectacle, une vue en plein écran, ou l'établi, qui sait encore seul ouvrir,
// nommer, reprendre de la DS et partager un morceau (jusqu'à S540). Un choix de l'app (localStorage), jamais du morceau ;
// au départ, le spectacle.
//
//   couche.montrer('etabli')     ou 'spectacle'
//   couche.choisir('vue-danse')  cette vue, et le spectacle
//   couche.suivante()            la vue d'après ; après la dernière, la première
//
// Dans la page d'un iPhone, window.brasCouche est cet objet : les parcours de la coque choisissent par lui.
import { VIEW } from '../../textes/bras-view';

export type Vue = keyof typeof VIEW.vues;
export const VUES = Object.keys(VIEW.vues) as readonly Vue[];
export type Montre = 'spectacle' | 'etabli';
export const CLES = { montre: 'bras.couche', vue: 'bras.vue' } as const;

function lire(cle: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function garder(cle: string, valeur: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(cle, valeur);
  } catch (e) {
    console.warn(`${cle} : ${String(e)}`);
  }
}
const estUneVue = (v: string | null): v is Vue => VUES.some((x) => x === v);
const vueLue = (): Vue => {
  const v = lire(CLES.vue);
  return estUneVue(v) ? v : 'vue-chef';
};

export class Couche {
  private lue = $state<Montre>(lire(CLES.montre) === 'etabli' ? 'etabli' : 'spectacle');
  private choisie = $state<Vue>(vueLue());

  get montre(): Montre {
    return this.lue;
  }
  get vue(): Vue {
    return this.choisie;
  }
  montrer(quoi: Montre): void {
    this.lue = quoi;
    garder(CLES.montre, quoi);
  }
  choisir(vue: Vue): void {
    this.choisie = vue;
    garder(CLES.vue, vue);
    this.montrer('spectacle');
  }
  suivante(): void {
    this.choisir(VUES[(VUES.indexOf(this.choisie) + 1) % VUES.length] ?? 'vue-chef');
  }
}
export const couche = new Couche();
