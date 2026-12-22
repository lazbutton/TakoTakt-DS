<script lang="ts" module>
  /** Ce que balaie une modulation, en places sur la jauge (de 0 à 1), et où elle en est. */
  export interface Modulation {
    de: number;
    a: number;
    ici?: number | undefined;
  }
</script>

<script lang="ts">
  // La jauge d'une cellule : de 0 à 1, ou depuis un centre ; des segments pour un choix ; la bande
  // citron de ce qui module, avec le point où elle en est.
  interface Props {
    /** La place, de 0 à 1 ; sans elle (ni segments), la jauge est vide. */
    place?: number | undefined;
    centre?: number | undefined;
    /** Le rang du choix, et leur nombre. */
    segments?: readonly [number, number] | undefined;
    modulation?: Modulation | undefined;
    eteinte?: boolean;
  }
  let { place, centre, segments, modulation, eteinte = false }: Props = $props();
  const debut = $derived(place === undefined ? 0 : Math.min(centre ?? 0, place));
  const fin = $derived(place === undefined ? 0 : Math.max(centre ?? 0, place));
</script>

{#if segments}
  <span class={['segments', { serres: segments[1] > 8, eteinte }]}>
    {#each { length: segments[1] }, i (i)}<span class={{ ici: i === segments[0] }}></span>{/each}
  </span>
{:else}
  <span class={['jauge', { eteinte }]}>
    {#if place !== undefined}
      <span class="rail"></span>
      {#if fin > debut}
        <span class="part" style:left="{debut * 100}%" style:width="{(fin - debut) * 100}%"></span>
      {/if}
      <span class="repere" style:left="calc({place * 100}% - 1px)"></span>
      {#if modulation}
        <span
          class="bande"
          style:left="{Math.min(modulation.de, modulation.a) * 100}%"
          style:width="{Math.abs(modulation.a - modulation.de) * 100}%"
        ></span>
        {#if modulation.ici !== undefined}
          <!-- Ce point bouge à chaque image : il glisse par une transformation, sans refaire la mise en page. -->
          <span class="course" style:transform="translateX({modulation.ici * 100}%)"><span class="point"></span></span>
        {/if}
      {/if}
    {/if}
  </span>
{/if}

<style>
  .segments {
    display: flex;
    gap: 3px;
    height: 9px;
    align-items: flex-end;
  }
  .segments.serres {
    gap: 1px;
  }
  .segments span {
    flex: 1;
    height: 3px;
    border-radius: 2px;
    background: var(--creux);
  }
  .segments .ici {
    background: var(--piste);
  }
  .jauge {
    position: relative;
    display: block;
    height: 9px;
  }
  .jauge span {
    position: absolute;
  }
  .rail,
  .part {
    bottom: 0;
    height: 3px;
    border-radius: 2px;
  }
  .rail {
    left: 0;
    right: 0;
    background: var(--creux);
  }
  .part {
    background: var(--piste);
  }
  .eteinte .part,
  .eteinte .ici {
    background: var(--eteint);
  }
  .repere {
    bottom: -1px;
    width: 2px;
    height: 7px;
    border-radius: 1px;
    background: var(--blanc);
  }
  .bande {
    bottom: 6px;
    height: 2px;
    border-radius: 1px;
    background: color-mix(in srgb, var(--citron) 68%, var(--panneau));
  }
  .course {
    left: 0;
    right: 0;
    bottom: 4.5px;
    height: 5px;
    pointer-events: none;
  }
  .point {
    left: -2.5px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--citron);
  }
</style>
