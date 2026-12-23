<script lang="ts">
  // TakoTakt Atelier : la fenêtre, ses lieux (lieux/) et ses feuilles (feuilles/). Elle est posée par fenetre/.
  import { magasin } from './etat/magasin.svelte';
  import Fenetre from './fenetre/Fenetre.svelte';

  // L'état du moteur, noté sur la racine de la page une fois affiché : c'est là que les essais de
  // l'app entière le lisent (principal/essai.ts).
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
</script>

<Fenetre />
