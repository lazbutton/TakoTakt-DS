<script lang="ts">
  // Des hauteurs de 0 à 1 côte à côte (e_macros() des maquettes) : les huit macros.
  interface Props {
    l: number;
    h: number;
    valeurs: readonly number[];
    etiquette: string;
  }
  let { l, h, valeurs, etiquette }: Props = $props();
  const large = $derived((l - 28) / valeurs.length);
</script>

<svg width={l} height={h} role="img" aria-label={etiquette}>
  {#each valeurs as v, k (k)}
    <rect class="fond" x={14 + k * large + 3} y="12" width={large - 6} height={h - 24} rx="3" />
    <rect x={14 + k * large + 3} y={h - 12 - v * (h - 24)} width={large - 6} height={v * (h - 24)} rx="3" />
  {/each}
</svg>

<style>
  svg {
    display: block;
  }
  rect {
    fill: var(--piste);
  }
  .fond {
    fill-opacity: 0.12;
  }
</style>
