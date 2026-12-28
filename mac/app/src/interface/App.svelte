<script lang="ts">
  // TakoTakt Atelier : la fenêtre à deux modes (modes/), et ses feuilles (feuilles/) ; ou la nouvelle (bureau/), quand on
  // l'a choisie au menu View (S601).
  import Bureau from './bureau/Fenetre.svelte';
  import { quelle } from './bureau/quelle.svelte';
  import { magasin } from './etat/magasin.svelte';
  import Fenetre from './modes/Fenetre.svelte';

  // L'état du moteur, noté sur la racine de la page une fois affiché : c'est là que les essais de
  // l'app entière le lisent (principal/essai.ts).
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
  // Le menu coche celle qu'on voit ; la nouvelle dit elle-même ce qu'elle sait ouvrir.
  $effect(() => {
    if (quelle.fenetre === 'classique') window.atelier.menu?.montrer?.({ neuve: false, lieux: [] });
  });
</script>

{#if quelle.fenetre === 'neuve'}<Bureau />{:else}<Fenetre />{/if}
