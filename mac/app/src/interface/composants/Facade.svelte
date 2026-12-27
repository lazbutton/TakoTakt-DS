<script lang="ts">
  // La façade : là où l'on règle. Sous un écran, ou seule (un panneau).
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet;
    seule?: boolean;
    rayon?: number;
    marge?: string;
  }
  let { children, seule = false, rayon = 11, marge = '5px' }: Props = $props();
</script>

<div style:border-radius={seule ? `${rayon}px` : `3px 3px ${rayon}px ${rayon}px`} style:padding={marge}>
  {@render children()}
</div>

<style>
  div {
    flex: 1;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
</style>
