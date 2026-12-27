<script lang="ts">
  // Un écran de Sculpter (ecran() des maquettes) : un fond noir, son filet, et ce qu'on y dessine. Il donne sa taille
  // à son contenu, en points : {#snippet children(l, h)}. Sans largeur, il prend celle qui reste.
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet<[number, number]>;
    largeur?: number | undefined;
    /** Sans hauteur, celle de ce qui l'entoure. */
    hauteur?: number | undefined;
  }
  let { children, largeur, hauteur }: Props = $props();
  let l = $state(0);
  let h = $state(0);
</script>

<div
  class={{ souple: largeur === undefined }}
  style:--l={largeur === undefined ? undefined : `${largeur}px`}
  style:height={hauteur === undefined ? undefined : `${hauteur}px`}
  bind:clientWidth={l}
  bind:clientHeight={h}
>
  {#if l > 0 && h > 0}{@render children(l, h)}{/if}
</div>

<style>
  div {
    position: relative;
    flex: 0 0 var(--l);
    align-self: stretch;
    min-height: 0;
    border-radius: 10px;
    background: var(--ecran);
    overflow: hidden;
  }
  .souple {
    flex: none;
  }
  /* Le filet passe devant le dessin, comme sur les planches il passe dessous sans jamais le toucher. */
  div::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 10px;
    box-shadow: inset 0 0 0 1px var(--filet);
    pointer-events: none;
  }
  @media (max-width: 1300px) {
    div:not(.souple) {
      flex-basis: calc(var(--l) * 0.72);
    }
  }
</style>
