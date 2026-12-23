<script lang="ts">
  // La petite étiquette blanche qui dit quel contrôleur tient une zone (etiquette() des maquettes). Elle se pose
  // sur le bord du haut d'un élément en « position: relative ».
  import type { Snippet } from 'svelte';

  let { children, gauche = 10 }: { children: Snippet; gauche?: number } = $props();
</script>

<span style:left="{gauche}px">{@render children()}</span>

<style>
  span {
    position: absolute;
    top: -9px;
    display: flex;
    align-items: center;
    height: 16px;
    padding: 0 7px;
    border-radius: 8px;
    background: var(--blanc);
    color: var(--nuit);
    font-size: 10px;
    font-weight: 750;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;
    pointer-events: none;
  }
</style>
