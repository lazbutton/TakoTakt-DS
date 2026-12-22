<script lang="ts">
  // TakoTakt Atelier : la fenêtre. Le cadre (cadre/) la remplit ; les écrans (ecrans/) s'y posent.
  import Cadre from './cadre/Cadre.svelte';
  import { magasin } from './etat/magasin.svelte';

  // L'état du moteur, noté sur la racine de la page une fois affiché : c'est là que les essais de
  // l'app entière le lisent (principal/essai.ts), quel que soit le cadre dessiné ici.
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
</script>

<Cadre />
