<script lang="ts">
  // La sonothèque (Sonotheque.png) : les familles, la liste, la carte des sons, Varier et Croiser. Elle fait entendre un
  // son sur la piste sans le charger ; quitter l'écran rend à la piste le sien.
  import { onDestroy } from 'svelte';

  import { SONOTHEQUE as T } from '../../textes/sonotheque';
  import Carte from './Carte.svelte';
  import Croiser from './Croiser.svelte';
  import Filtres from './Filtres.svelte';
  import Liste from './Liste.svelte';
  import { sonotheque as s } from './sonotheque.svelte';
  import Varier from './Varier.svelte';

  let haut = $state(642);
  let carte = $state(398);
  let liste = $state<{ montrer: () => void }>();

  /** La charnière et la façade d'un module à une rangée de cellules. */
  const SOUS_L_ECRAN = 77;
  const varier = $derived(haut < 600 ? 110 : 156);

  onDestroy(() => s.rendre());

  // Les sons des coins de « Croiser » se lisent d'avance : le mélange ne les attend pas.
  $effect(() => {
    for (const c of s.coins) if (c.id !== '' && s.dejaLu(c.id) === null) void s.fichier(c.id);
  });

  function touche(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented || s.ecoute === null) return;
    e.preventDefault();
    s.rendre();
  }
</script>

<svelte:window onkeydown={touche} />

<div class="sonotheque" role="region" aria-label={T.ecran} bind:clientHeight={haut}>
  <Filtres />
  <Liste bind:this={liste} />
  <div class="droite">
    <div class="haut" bind:clientHeight={carte}>
      <Carte hauteur={Math.max(120, carte - SOUS_L_ECRAN)} ouvrirListe={() => liste?.montrer()} />
    </div>
    <div class="bas" style:height="{varier + SOUS_L_ECRAN}px">
      <Varier hauteur={varier} />
      <Croiser hauteur={varier} />
    </div>
  </div>
</div>

<style>
  .sonotheque {
    flex: 1;
    min-height: 0;
    min-width: 0;
    display: flex;
    gap: 10px;
  }
  .droite {
    min-width: 0;
    min-height: 0;
    flex: 562 1 562px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .haut {
    flex: 1;
    min-height: 0;
    display: flex;
    overflow: hidden;
  }
  .bas {
    flex: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
</style>
