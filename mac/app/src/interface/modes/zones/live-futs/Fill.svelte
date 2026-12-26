<script lang="ts">
  // « Fill », tenu : il part au pas suivant et se redit jusqu'à ce qu'on lâche (S301). Quoi qu'il arrive, il se lâche.
  import { live } from '../../../etat/live.svelte';
  import { FUTS_ENERGIE } from '../../../textes/futs-energie';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
  import { Tenue } from '../futs/tenue.svelte';

  let { hauteur }: { hauteur: number } = $props();

  const tenue = new Tenue({ prendre: () => live.relancer(true), lacher: () => live.relancer(false) });
  const tenu = $derived(live.fill !== null);
</script>

<button
  type="button"
  class={{ tenu }}
  style:height="{hauteur}px"
  aria-pressed={tenu}
  data-fill
  data-aide="futs-fill"
  {...tenue.evenements}
>
  <span class="nom">{FUTS_ENERGIE.fill}</span>
  {#if hauteur >= 48}<span class="dit">{T.tenir}</span>{/if}
</button>

<style>
  button {
    --fond: color-mix(in srgb, var(--citron) 24%, var(--panneau));
    width: 100%;
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    border-radius: 12px;
    background: var(--fond);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--citron) 50%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 35%, var(--citron));
    touch-action: none;
  }
  .tenu {
    --fond: var(--citron);
    color: var(--encre);
  }
  .nom {
    font-size: 19px;
    font-weight: 760;
  }
  .dit {
    font-size: 11px;
    font-weight: 580;
    opacity: 0.8;
  }
</style>
