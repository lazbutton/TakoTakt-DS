<script lang="ts">
  // Le trait autour d'une zone d'un dessin (cadre_zone() des maquettes).
  import type { Zone } from './mesures';

  let {
    zone,
    teinte,
    marge = 5,
    rayon = 10,
  }: { zone: Zone; teinte: string; marge?: number; rayon?: number } = $props();
</script>

<span
  style:left="{zone.x - marge}px"
  style:top="{zone.y - marge}px"
  style:width="{zone.w + 2 * marge}px"
  style:height="{zone.h + 2 * marge}px"
  style:border-radius="{rayon}px"
  style:--marque="var(--{teinte})"
></span>

<style>
  span {
    position: absolute;
    box-shadow: inset 0 0 0 2px var(--marque);
    pointer-events: none;
  }
</style>
