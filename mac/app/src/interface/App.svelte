<script lang="ts">
  // TakoTakt Atelier : la fenêtre. Deux interfaces vivent côte à côte tant que la nouvelle se construit
  // (mac/PLAN-INTERFACE.md) : l'ancienne, le cadre (cadre/) et ses écrans (ecrans/), reste celle qui s'ouvre ; la
  // nouvelle, la fenêtre (fenetre/), ses lieux (lieux/) et ses feuilles (feuilles/), se choisit par le menu
  // Présentation, et l'app s'en souvient.
  import Cadre from './cadre/Cadre.svelte';
  import { lieux } from './etat/lieux.svelte';
  import { magasin } from './etat/magasin.svelte';
  import Fenetre from './fenetre/Fenetre.svelte';

  // L'état du moteur, noté sur la racine de la page une fois affiché : c'est là que les essais de
  // l'app entière le lisent (principal/essai.ts), quel que soit le cadre dessiné ici.
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
  // Et laquelle des deux interfaces est montrée, pour les mêmes essais.
  $effect(() => {
    document.documentElement.dataset['interface'] = lieux.interface;
    // Le menu de macOS n'offre que ce qu'elle a.
    window.atelier.menu?.montrer(lieux.interface);
  });
</script>

{#if lieux.interface === 'nouvelle'}<Fenetre />{:else}<Cadre />{/if}
