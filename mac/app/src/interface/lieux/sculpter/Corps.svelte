<script lang="ts">
  // La carte où une page empile ses rangées : 1408 × 578 à (16, 204) à 1440 × 900. Une page qui veut autre chose à côté
  // (la table des fils) en pose deux : la place est une rangée.
  import type { Snippet } from 'svelte';

  import { Carte } from '../../composants/grille';

  interface Props {
    children: Snippet;
    etiquette: string;
    /** Entre deux rangées. */
    ecart?: number;
  }
  let { children, etiquette, ecart = 8 }: Props = $props();
</script>

<Carte souple marge="10px" role="group" aria-label={etiquette}>
  <div class="corps" style:gap="{ecart}px">{@render children()}</div>
</Carte>

<style>
  .corps {
    height: 100%;
    display: flex;
    flex-direction: column;
  }
</style>
