<script lang="ts">
  // La forme d'un son : son enveloppe en barres autour du milieu (forme() des maquettes). La teinte vient de
  // `color` : le parent la donne.
  import { barresDe } from './formes';

  interface Props {
    /** De 0 à 100. */
    valeurs: readonly number[];
    largeur: number;
    hauteur: number;
  }
  let { valeurs, largeur, hauteur }: Props = $props();
  const barres = $derived(barresDe(valeurs, largeur, hauteur));
</script>

<svg width={largeur} height={hauteur} viewBox="0 0 {largeur} {hauteur}" aria-hidden="true">
  {#each barres as b, k (k)}
    <rect x={b.x} y={b.y} width={b.l} height={b.h} rx={b.r} fill-opacity={b.pale ? 0.45 : 1} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    fill: currentColor;
  }
</style>
