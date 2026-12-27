<script lang="ts">
  // Une rangée de cellules : quatre dans une façade d'un quart de fenêtre.
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div>{@render children()}</div>

<style>
  div {
    display: flex;
    min-width: 0;
  }
</style>
