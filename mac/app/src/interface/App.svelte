<script lang="ts">
  // TakoTakt Atelier : la fenêtre, et ses feuilles (feuilles/). Deux fenêtres vivent côte à côte jusqu'à la bascule
  // (mac/PLAN-COMPO.md) : celle des quatre lieux (fenetre/, lieux/), qui s'ouvre par défaut, et celle à deux modes
  // (modes/). Le menu Présentation passe de l'une à l'autre (modes.changerDeFenetre).
  import { magasin } from './etat/magasin.svelte';
  import { modes } from './etat/modes.svelte';
  import Fenetre from './fenetre/Fenetre.svelte';
  import FenetreAModes from './modes/Fenetre.svelte';

  // L'état du moteur, noté sur la racine de la page une fois affiché : c'est là que les essais de
  // l'app entière le lisent (principal/essai.ts).
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
</script>

{#if modes.fenetre === 'modes'}<FenetreAModes />{:else}<Fenetre />{/if}
