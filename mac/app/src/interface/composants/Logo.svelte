<script lang="ts">
  // Le T de TakoTakt : seize pads, ceux du T allumés.
  import { TEXTES_COMPOSANTS } from '../textes/composants';

  let { taille = 20 }: { taille?: number } = $props();
  const pads = Array.from({ length: 16 }, (_, i) => ({
    x: (i % 4) * 5,
    y: Math.floor(i / 4) * 5,
    allume: i < 4 || i % 4 === 1 || i % 4 === 2,
  }));
</script>

<svg width={taille} height={taille} viewBox="0 0 19 19" role="img" aria-label={TEXTES_COMPOSANTS.logo}>
  {#each pads as p, i (i)}<rect x={p.x} y={p.y} width="4" height="4" rx="1.1" class={{ allume: p.allume }} />{/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  rect {
    fill: var(--creux);
  }
  .allume {
    fill: var(--rose);
  }
</style>
