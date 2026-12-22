<script lang="ts">
  // Un petit tracé, au trait de la couleur du texte : une forme d'onde, une source.
  import { chemin } from '../../composants';
  import type { Trace } from './traces';

  let { points, largeur = 30, hauteur = 16 }: { points: Trace; largeur?: number; hauteur?: number } = $props();
  const d = $derived(
    chemin(points.map(([x, y]) => [2 + (largeur - 4) * x, hauteur / 2 - (hauteur / 2 - 2.5) * y] as const)),
  );
</script>

<svg width={largeur} height={hauteur} aria-hidden="true"><path {d} /></svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
