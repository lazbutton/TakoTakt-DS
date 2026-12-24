<script lang="ts">
  // TakoTakt Atelier : la fenêtre à deux modes (modes/), et ses feuilles (feuilles/). Celle des quatre lieux, d'avant elle
  // (fenetre/, lieux/), reste à côté jusqu'à ce qu'on la retire (mac/PLAN-COMPO.md, S115) : le menu Présentation passe
  // de l'une à l'autre (modes.changerDeFenetre), et le choix se garde.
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

{#if modes.fenetre === 'lieux'}<Fenetre />{:else}<FenetreAModes />{/if}
