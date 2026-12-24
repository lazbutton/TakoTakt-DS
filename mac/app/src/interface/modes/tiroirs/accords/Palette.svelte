<script lang="ts">
  // La palette de la tonalité : ses sept accords et « Autre accord », puis ceux du mode parallèle ; ou, à leur place,
  // « Autre accord » déplié (les douze fondamentales, les vingt et une qualités). Les tuiles, « Autre accord » et ses
  // gestes sont ceux de lieux/accords/ ; ici, seule la mise en rangées change avec la place (Tiroir.svelte).
  import type { Reglages } from '../../../../modele';
  import { Cap, Icone } from '../../../composants/grille';
  import { nomDeLAccord } from '../../../etat/accords';
  import { degreDe } from '../../../fenetre/gamme';
  import {
    estDeLui,
    estLui,
    nomDeLaGamme,
    parallele,
    plusSombre,
    type AccordPropose,
    type paletteDe,
  } from '../../../lieux/accords/harmonie';
  import Tous from '../../../lieux/accords/Tous.svelte';
  import Tuile from '../../../lieux/accords/Tuile.svelte';
  import { ACCORDS } from '../../../textes/accords';

  let {
    accords,
    choisi,
    palette,
    tous = $bindable(),
  }: {
    accords: readonly Reglages[];
    choisi: Reglages;
    palette: ReturnType<typeof paletteDe>;
    tous: boolean;
  } = $props();

  const T = ACCORDS.palette;

  /** L'accord choisi n'est dans aucune des deux rangées : « Autre accord » le montre. */
  const ailleurs = $derived(![...palette.tonalite, ...palette.empruntes].some((a) => estLui(a, choisi)));
  const dans = (a: AccordPropose): boolean => accords.some((x) => estDeLui(a, x));
  const nomChoisi = $derived(nomDeLAccord({ ...choisi, 'accord.renversement': 0, 'accord.voicing': 0 }));
  const degreChoisi = $derived(degreDe(palette.gamme.tonique, choisi));
</script>

<!-- Le nom « palette » est celui que visent les essais du lieu d'aujourd'hui. -->
<div class="palette">
  {#if tous}
    <Tous gamme={palette.gamme} {choisi} fermer={() => (tous = false)} />
  {:else}
    <div class="legende">
      <Cap>{T.dans(nomDeLaGamme(palette.gamme))}</Cap><span class="quoi">{T.dansQuoi}</span>
    </div>
    <div class="rangee">
      {#each palette.tonalite as a (a.fondamentale)}
        <Tuile accord={a} tenu={estLui(a, choisi)} dans={dans(a)} />
      {/each}
      <button
        type="button"
        class={['autre', { tenu: ailleurs }]}
        aria-label={ailleurs ? T.autreChoisi(nomChoisi, degreChoisi) : T.autre}
        onclick={() => (tous = true)}
      >
        {#if ailleurs}
          <span class="degre">{degreChoisi}</span><span class="nom">{nomChoisi}</span>
        {:else}
          <Icone nom="plus" taille={16} />
        {/if}
        <span>{T.autre}</span>
      </button>
    </div>
    <div class="legende suite">
      <Cap>{T.empruntes(nomDeLaGamme(parallele(palette.gamme)))}</Cap>
      <span class="quoi">{plusSombre(palette.gamme) ? T.sombres : T.clairs}</span>
    </div>
    <div class="rangee">
      {#each palette.empruntes as a (a.fondamentale)}
        <Tuile accord={a} tenu={estLui(a, choisi)} dans={dans(a)} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .palette {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .legende {
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .suite {
    margin-top: 14px;
  }
  .quoi {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Quatre par quatre : les tuiles se partagent la largeur. */
  .rangee {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-auto-rows: 84px;
    gap: 8px;
  }
  .autre {
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
    padding: 0 13px;
    border-radius: 12px;
    box-shadow: inset 0 0 0 1.5px var(--bord);
    white-space: nowrap;
    font-size: 12px;
    font-weight: 620;
    color: var(--second);
  }
  .autre:hover {
    background: var(--panneau);
  }
  .autre.tenu {
    gap: 3px;
    background: var(--piste);
    box-shadow: none;
    outline: 2px solid var(--blanc);
    outline-offset: 2px;
    font-size: 11px;
    color: var(--encre);
  }
  .degre {
    font-size: 12px;
    font-weight: 700;
  }
  .nom {
    font-size: 19px;
    font-weight: 740;
    letter-spacing: -0.01em;
    line-height: 22px;
  }
  /* La fenêtre basse : des tuiles moins hautes, pour que la progression tienne. */
  @container (max-width: 1279px) and (max-height: 575px) {
    .rangee {
      grid-auto-rows: 64px;
    }
    .rangee :global(button) {
      height: 64px;
    }
  }
  /* La grande : une rangée de huit, comme le lieu d'aujourd'hui. */
  @container (min-width: 1280px) {
    .rangee {
      grid-template-columns: repeat(8, minmax(0, 118px));
    }
  }
</style>
