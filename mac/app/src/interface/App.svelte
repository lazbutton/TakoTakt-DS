<script lang="ts">
  // TakoTakt Atelier : la fenêtre à deux modes (modes/), et ses feuilles (feuilles/).
  import { magasin } from './etat/magasin.svelte';
  import Fenetre from './modes/Fenetre.svelte';

  // L'état du moteur, noté sur la racine de la page une fois affiché : c'est là que les essais de
  // l'app entière le lisent (principal/essai.ts).
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
</script>

<Fenetre />
