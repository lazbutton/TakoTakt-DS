<script lang="ts">
  // Les huit macros en petit, ou les diodes de la sortie : des barres sur 28 de haut (mini_scope() des maquettes).
  interface Props {
    largeur: number;
    /** De 0 à 1 : la hauteur de chaque barre. */
    hauteurs?: readonly number[];
    /** Combien de diodes sont allumées, sur 22. */
    diodes?: number;
  }
  let { largeur, hauteurs, diodes = 0 }: Props = $props();
  const H = 28;
  const DIODES = 22;
  const teinte = (k: number): string =>
    k >= diodes ? 'var(--releve)' : k > 20 ? 'var(--rouge)' : k > 17 ? 'var(--citron)' : 'var(--vert)';
</script>

<svg viewBox="0 0 {largeur} {H}" style:width="{largeur}px" height={H} preserveAspectRatio="none" aria-hidden="true">
  {#if hauteurs}
    {#each hauteurs as v, k (k)}
      <rect
        class="barre"
        x={2 + (k * (largeur - 4)) / hauteurs.length}
        y={H - 2 - v * (H - 4)}
        width={(largeur - 4) / hauteurs.length - 3}
        height={v * (H - 4)}
        rx="1.5"
      />
    {/each}
  {:else}
    {#each { length: DIODES }, k (k)}
      <rect
        x={2 + (k * (largeur - 4)) / DIODES}
        y={H / 2 - 5}
        width={(largeur - 4) / DIODES - 2}
        height="10"
        rx="1.5"
        fill={teinte(k)}
      />
    {/each}
  {/if}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    max-width: 100%;
  }
  .barre {
    fill: currentColor;
  }
</style>
