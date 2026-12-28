// Pour un écran qui n'est pas une brique du Pupitre (BriqueLibre) et qui bouge avec le morceau : un nombre qui avance à
// chaque image du battement. Le lire dans « dessiner » suffit à se redessiner ; à l'arrêt il ne bouge plus, et plus
// rien ne se dessine.
import { onMount } from 'svelte';

import { battement } from './battement.svelte';

export class Images {
  n = $state(0);

  /** « bouge » : il vit de lui-même en ce moment (un bond), même à l'arrêt. À créer à l'ouverture d'un composant. */
  constructor(bouge: () => boolean = () => false) {
    onMount(() => battement.inscrire({ sale: true, vivante: bouge, dessiner: () => void this.n++ }));
  }
}
