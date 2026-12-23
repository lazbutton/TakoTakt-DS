<script lang="ts">
  // Huit variations du son, à écouter d'un clic (ecran_varier() des maquettes). « Encore » en sème d'autres, à l'écart
  // demandé, sans toucher à ce que « Garde » protège.
  import { Bouton, CelluleLibre, Module } from '../../composants';
  import { SONOTHEQUE as T } from '../../textes/sonotheque';
  import { dessinVariation } from './variation';
  import Reglette from './Reglette.svelte';
  import { ECART, sonotheque as s } from './sonotheque.svelte';
  import { GARDES } from './melangeurs';

  let { hauteur }: { hauteur: number } = $props();

  const rang = $derived(GARDES.indexOf(s.aGarder));
</script>

<div class="varier">
  <Module titre={T.varier.titre} {hauteur}>
    {#snippet ecran()}
      <div class="pads" role="group" aria-label={T.varier.titre}>
        {#each s.variations as son, i (i)}
          {const ici = $derived(s.ecoute?.son === son)}
          <button
            type="button"
            class={{ ici }}
            aria-label={T.varier.variation(i + 1)}
            aria-pressed={ici}
            onclick={() => s.essayerInvente(son, T.varier.variation(i + 1))}
          >
            <svg viewBox="0 0 58 58" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <path d={dessinVariation(son)} />
            </svg>
          </button>
        {/each}
      </div>
    {/snippet}
    <div class="cellules">
      <Reglette
        premiere
        legende={T.varier.ecart}
        valeur={s.ecart}
        min={ECART.min}
        max={ECART.max}
        changer={(v) => (s.ecart = v)}
      />
      <CelluleLibre
        legende={T.varier.garde}
        texte={T.varier.gardes[rang] ?? ''}
        segments={[rang, GARDES.length]}
        onclick={() => s.gardeSuivante()}
      />
      <span class="encore">
        <Bouton icone="de" hauteur={32} onclick={() => s.encore()}>{T.varier.encore}</Bouton>
      </span>
    </div>
  </Module>
</div>

<style>
  .varier {
    display: flex;
    min-width: 0;
    min-height: 0;
  }
  .pads {
    position: absolute;
    left: 10px;
    right: 10px;
    top: 34px;
    bottom: 10px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }
  button {
    min-width: 0;
    min-height: 0;
    padding: 0;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--panneau);
  }
  button:hover {
    background: var(--releve);
  }
  button.ici {
    background: color-mix(in srgb, var(--piste) 30%, var(--ecran));
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: color-mix(in srgb, var(--piste) 70%, var(--panneau));
    stroke-width: 1.8;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .ici svg {
    stroke: var(--piste);
  }
  .cellules {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .encore {
    flex: none;
    padding: 0 8px 0 6px;
  }
</style>
