<script lang="ts">
  // Huit variations du son, à écouter d'un clic (ecran_varier() des maquettes). « Encore » en sème d'autres, à l'écart
  // demandé, sans toucher à ce que « Garde » protège. Elles se font après que l'écran s'est peint, et seulement quand ce
  // module est là : la liste n'attend pas. En attendant, les pads d'avant s'effacent et ne se touchent pas.
  import { GARDES, NB_VARIATIONS } from '../../../modele';
  import { Bouton, CelluleLibre, Module } from '../../composants';
  import { SONOTHEQUE as T } from '../../textes/sonotheque';
  import { nomSansVariation } from './charger';
  import { dessinVariation } from './variation';
  import Reglette from './Reglette.svelte';
  import { ECART, sonotheque as s } from './sonotheque.svelte';

  let { hauteur }: { hauteur: number } = $props();

  /** Le temps qu'une flèche tenue dans la liste ne fasse rien calculer, et que l'écran se peigne. */
  const APRES_MS = 150;

  const rang = $derived(GARDES.indexOf(s.aGarder));
  const pads = $derived(Array.from({ length: NB_VARIATIONS }, (_, i) => s.variations[i] ?? null));
  const enAttente = $derived(!s.variationsAJour);

  $effect(() => {
    if (s.variationsAJour) return;
    void s.recette;
    const apres = setTimeout(() => s.faireVariations(), APRES_MS);
    return () => clearTimeout(apres);
  });
</script>

<div class="varier">
  <Module titre={T.varier.titre} {hauteur}>
    {#snippet ecran()}
      <div class={['pads', { enAttente }]} role="group" aria-label={T.varier.titre} aria-busy={enAttente}>
        {#each pads as son, i (i)}
          {const ici = $derived(son !== null && s.ecoute?.son === son)}
          <button
            type="button"
            class={{ ici }}
            aria-label={T.varier.variation(i + 1)}
            aria-pressed={ici}
            disabled={enAttente || son === null}
            onclick={() => {
              if (son !== null) s.essayerInvente(son, T.varier.variationDe(nomSansVariation(s.depart.son.nom), i + 1));
            }}
          >
            {#if son !== null}
              <svg viewBox="0 0 58 58" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <path d={dessinVariation(son, s.depart.son)} />
              </svg>
            {/if}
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
  .enAttente {
    opacity: 0.4;
  }
  button:hover:enabled {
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
