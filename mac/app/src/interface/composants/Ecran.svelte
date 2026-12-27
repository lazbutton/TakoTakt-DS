<script lang="ts">
  // Un écran : l'encre la plus noire et sa trame de pixels. Les dessins s'y posent en absolu.
  import type { Snippet } from 'svelte';

  interface Props {
    children?: Snippet;
    hauteur?: number;
    /** Un écran seul est rond partout ; celui d'un module, en haut seulement. */
    seul?: boolean;
    /** Son cadre s'allume : le module qu'on tient. */
    tenu?: boolean;
  }
  let { children, hauteur, seul = false, tenu = false }: Props = $props();
</script>

<div class={{ seul, tenu }} style:height={hauteur === undefined ? undefined : `${hauteur}px`}>
  {@render children?.()}
</div>

<style>
  div {
    position: relative;
    flex: none;
    overflow: hidden;
    border-radius: 11px 11px 3px 3px;
    background:
      radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--creux) 42%, var(--ecran)) 0.8px, transparent 1px) 0
        0 / 8px 8px,
      var(--ecran);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--creux) 45%, var(--ecran));
  }
  .seul {
    border-radius: 11px;
  }
  .tenu {
    outline: 1.5px solid color-mix(in srgb, var(--piste) 75%, var(--ecran));
  }
</style>
