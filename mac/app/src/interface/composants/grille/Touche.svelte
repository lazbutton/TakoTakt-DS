<script lang="ts">
  // Une touche du clavier du Mac, pour dire un raccourci (touche() des maquettes).
  import type { Snippet } from 'svelte';

  let { children, largeur = 20 }: { children: Snippet; largeur?: number } = $props();
</script>

<kbd style:min-width="{largeur}px">{@render children()}</kbd>

<style>
  kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
    height: 20px;
    padding: 0 6px;
    border-radius: 5px;
    background: var(--releve);
    box-shadow:
      inset 0 -1.5px 0 var(--nuit),
      inset 0 0 0 1px var(--bord);
    color: var(--second);
    font: inherit;
    font-size: 11px;
    font-weight: 650;
  }
</style>
