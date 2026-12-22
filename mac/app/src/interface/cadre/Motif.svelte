<script lang="ts">
  // Le motif d'une piste en miniature : seize pas, la hauteur dit la vélocité, le pas où passe la lecture
  // est blanc. Deux tailles : la carte d'une piste, et une ligne d'Importer.
  import type { Miniature } from '../etat/vues';

  interface Props {
    motif: Miniature;
    /** La part de la teinte dans un pas qui joue, de 0 à 1. */
    force?: number;
    grand?: boolean;
  }
  let { motif, force = 1, grand = false }: Props = $props();

  const hauteur = (v: number): number =>
    grand ? (v === 0 ? 4 : 7 + Math.round((15 * v) / 127)) : v === 0 ? 3 : 5 + Math.round((9 * v) / 127);
</script>

<span class={['motif', { grand }]} aria-hidden="true" style:--force="{force * 100}%">
  {#each motif.velocites as v, i (i)}
    <span class={{ joue: v, ici: v && i === motif.tete, fini: v === null }} style:height="{hauteur(v ?? 0)}px"></span>
  {/each}
</span>

<style>
  .motif {
    display: flex;
    align-items: flex-end;
    gap: 1.5px;
    height: 14px;
  }
  .motif span {
    width: 6px;
    border-radius: 1.5px;
    background: var(--creux);
  }
  .motif span:nth-child(4n + 5) {
    margin-left: 3px;
  }
  .motif .joue {
    background: color-mix(in srgb, var(--piste) var(--force), var(--panneau));
  }
  .motif .ici {
    background: var(--blanc);
  }
  .motif .fini {
    background: none;
  }
  .grand {
    gap: 2px;
    height: 24px;
  }
  .grand span {
    width: 9px;
    border-radius: 2px;
  }
  .grand span:nth-child(4n + 5) {
    margin-left: 4px;
  }
</style>
