<!--
  L'iPhone couché : une vue en plein écran, et rien d'autre (S533). Un toucher passe à la suivante, ou relance
  un moteur parti pour de bon. Ce fichier pose la
  toile et la mesure ; ce qu'elle montre est dans vue.svelte.ts, ce qu'on y choisit dans couche.svelte.ts.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import { lumiere } from '../../etabli/lumiere.svelte';
  import { VIEW } from '../../textes/bras-view';
  import { lire } from '../cadre';
  import { bras } from '../etat.svelte';
  import { couche } from './couche.svelte';
  import { enPanne, spectacle } from './vue.svelte';

  let racine: HTMLElement;
  let canvas: HTMLCanvasElement;

  function mesurer(): void {
    const marge = (cote: string): number =>
      parseFloat(getComputedStyle(racine).getPropertyValue(`padding-${cote}`)) || 0;
    spectacle.mesure = {
      l: racine.clientWidth,
      h: racine.clientHeight,
      gauche: marge('left'),
      droite: marge('right'),
    };
  }
  onMount(() => {
    mesurer();
    const yeux = new ResizeObserver(mesurer);
    yeux.observe(racine);
    const fins = [spectacle.brancher(canvas), lumiere.suivre(), () => yeux.disconnect()];
    return () => fins.forEach((f) => f());
  });
  const toucher = (): void => (enPanne() ? magasin.relancer() : couche.suivante());
  /** La barre d'espace d'un clavier branché lit et arrête, comme debout ; elle ne change pas de vue. */
  function touche(e: KeyboardEvent): void {
    if (e.code !== 'Space' || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) lire();
  }
  // Couché depuis LIVE, lire lit le morceau, scène après scène, comme debout.
  $effect(() => (bras.mode === 'live' ? atelier.menerLeMorceau() : undefined));
  // L'état du moteur, sur la racine : comme sur les bras et sur l'établi.
  $effect(() => {
    document.documentElement.dataset['moteur'] = magasin.moteur.etat;
  });
</script>

<svelte:window onkeydown={touche} onkeyup={touche} />

<div bind:this={racine} class="spectacle" data-vue={couche.vue}>
  <button type="button" aria-label={enPanne() ? VIEW.panne : `${VIEW.dit}, ${VIEW.vues[couche.vue]}`} onclick={toucher}>
    <canvas bind:this={canvas} style:filter={lumiere.filtre}></canvas>
  </button>
</div>

<style>
  .spectacle {
    position: fixed;
    inset: 0;
    z-index: 50;
    box-sizing: border-box;
    /* La toile va jusqu'aux bords ; la vue se tient au milieu de ce que laisse l'encoche, que lit « mesurer ». */
    padding: 0 env(safe-area-inset-right) 0 env(safe-area-inset-left);
    background: #000;
    overflow: hidden;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    overscroll-behavior: none;
    touch-action: none;
  }
  button {
    position: absolute;
    inset: 0;
    padding: 0;
    border: 0;
    background: none;
    outline: none;
    touch-action: none;
  }
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
