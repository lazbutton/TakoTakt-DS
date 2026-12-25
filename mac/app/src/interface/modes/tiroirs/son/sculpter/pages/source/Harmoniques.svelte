<script lang="ts">
  // Ce que pèse chaque rang de la note dans le mélange (e_harmo() des maquettes) : trente raies, les huit premières
  // pleines, sur le lit du bruit ; à gauche, le sous-oscillateur, qui chante sous la note.
  import { RAIES } from './lois';

  interface Props {
    l: number;
    h: number;
    /** De 0 à 1, du premier rang au trentième. */
    raies: readonly number[];
    /** Le bruit sous chaque rang, de 0 à 1 ; vide : aucun. */
    lit: readonly number[];
    /** Le sous-oscillateur, de 0 à 1. */
    sub: number;
    etiquette: string;
  }
  let { l, h, raies, lit, sub, etiquette }: Props = $props();

  const large = $derived((l - 24) / RAIES);
  const bas = $derived(h - 12);
  const haut = $derived(h - 26);
</script>

<svg width={l} height={h} role="img" aria-label={etiquette}>
  {#each lit as b, k (k)}
    <rect class="bruit" x={12 + k * large} y={bas - b * haut} width={large - 2.2} height={b * haut} rx="1" />
  {/each}
  {#each raies as a, k (k)}
    <rect
      class={['raie', { loin: k >= 8 }]}
      x={12 + k * large}
      y={bas - a * haut}
      width={large - 2.2}
      height={a * haut}
      rx="1.4"
    />
  {/each}
  {#if sub > 0}
    <rect class="raie loin sub" x="3" y={bas - sub * haut} width="5" height={sub * haut} rx="1.4" />
  {/if}
</svg>

<style>
  svg {
    display: block;
  }
  .raie {
    fill: var(--piste);
  }
  .loin {
    fill-opacity: 0.6;
  }
  .bruit {
    fill: var(--releve);
  }
</style>
