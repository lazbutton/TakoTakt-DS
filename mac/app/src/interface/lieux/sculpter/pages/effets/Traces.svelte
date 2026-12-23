<script lang="ts">
  // Les traces d'un dessin, en SVG, à la taille de l'écran qui les porte.
  import type { Trace } from './traces';

  let { traces, l, h }: { traces: readonly Trace[]; l: number; h: number } = $props();
</script>

<svg width={l} height={h} viewBox="0 0 {l} {h}" aria-hidden="true">
  {#each traces as t, i (i)}
    {#if t.t === 'ligne'}
      <line
        x1={t.x1}
        y1={t.y1}
        x2={t.x2}
        y2={t.y2}
        stroke-width={t.e ?? 1}
        stroke-dasharray={t.tirets}
        style:stroke={t.c}
      />
    {:else if t.t === 'chemin'}
      <path
        d={t.d}
        stroke-width={t.e ?? 0}
        stroke-linejoin="round"
        stroke-linecap="round"
        fill-opacity={t.opacite}
        style:stroke={t.c ?? 'none'}
        style:fill={t.fond ?? 'none'}
      />
    {:else if t.t === 'rect'}
      <rect x={t.x} y={t.y} width={Math.max(t.l, 0)} height={Math.max(t.h, 0)} rx={t.r} style:fill={t.c} />
    {:else if t.t === 'rond'}
      <circle cx={t.x} cy={t.y} r={t.r} stroke-width={t.e ?? 0} style:fill={t.c} style:stroke={t.bord ?? 'none'} />
    {:else}
      <text
        x={t.x}
        y={t.y}
        font-size={t.taille ?? 12}
        font-weight={t.graisse ?? 500}
        text-anchor={t.ancre ?? 'start'}
        style:fill={t.c}
      >
        {t.texte}
      </text>
    {/if}
  {/each}
</svg>

<style>
  svg {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    overflow: hidden;
    pointer-events: none;
  }
</style>
