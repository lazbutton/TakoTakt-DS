<script lang="ts">
  // La carte où une page empile ses rangées : 1408 × 578 à (16, 204) à 1440 × 900. Une page qui veut autre chose à côté
  // (la table des fils) en pose deux : la place est une rangée.
  import type { Snippet } from 'svelte';

  import { Carte } from '../../../../composants/grille';

  interface Props {
    children: Snippet;
    etiquette: string;
    /** Entre deux rangées. */
    ecart?: number;
    /** Plus basse que cela, la carte prend la classe « serre » : à la page de s'y serrer. */
    serreSous?: number;
  }
  let { children, etiquette, ecart = 8, serreSous = 0 }: Props = $props();
  let haut = $state(0);
</script>

<Carte souple marge="10px" role="group" aria-label={etiquette}>
  <div class={['corps', { serre: haut > 0 && haut < serreSous }]} style:gap="{ecart}px" bind:clientHeight={haut}>
    {@render children()}
  </div>
</Carte>

<style>
  .corps {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
</style>
