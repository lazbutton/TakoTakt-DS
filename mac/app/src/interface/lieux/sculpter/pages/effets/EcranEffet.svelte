<script lang="ts">
  // L'écran d'un effet qui n'est pas l'Égaliseur : les traces d'ecrans/effets/dessins.ts, telles quelles, avec le
  // spectre derrière quand le dessin est gradué en fréquences, et la baisse de gain d'un effet de dynamique.
  import { versNorme, reglage } from '../../../../../gen/registre';
  import Baisse from '../../../../ecrans/effets/Baisse.svelte';
  import { baisseDe } from '../../../../ecrans/effets/baisse';
  import { dessiner } from '../../../../ecrans/effets/dessins';
  import { moduleDe } from '../../../../ecrans/effets/facade';
  import SpectreDerriere from '../../../../ecrans/effets/SpectreDerriere.svelte';
  import Traces from '../../../../ecrans/effets/Traces.svelte';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { magasin } from '../../../../etat/magasin.svelte';
  import { EFFETS_SCULPTER as T } from '../../../../textes/sculpter-mouvement';
  import { idDe } from './effets';

  interface Props {
    l: number;
    h: number;
    rang: number;
    sorte: string;
  }
  let { l, h, rang, sorte }: Props = $props();

  const tranche = $derived(atelier.piste);
  const module = $derived(moduleDe(sorte));
  const dessin = $derived.by(() => {
    const m = module;
    if (m === undefined) return null;
    const v = (court: string): number => atelier.valeur({ tranche, rang, id: idDe(m, court) });
    const places = m.reglages.map((c) => versNorme(reglage(idDe(m, c)), v(c)));
    return dessiner(sorte, { l, h, page: 0, v, places });
  });
  const spectre = $derived(atelier.regards.spectre(tranche));
  const nom = $derived(module?.nom ?? sorte);
</script>

<div role="img" aria-label={T.ecran(nom)}>
  {#if dessin}
    {#if dessin.spectre && spectre}<SpectreDerriere bandes={spectre} place={dessin.spectre} {l} {h} />{/if}
    <Traces traces={dessin.traces} {l} {h} />
    {#if dessin.rail}
      <span class="rail" style:left="{dessin.rail.x}px" style:top="{dessin.rail.y}px" style:height="{dessin.rail.h}px">
        <Baisse db={baisseDe(magasin.baisses, tranche, rang)} {nom} />
      </span>
    {/if}
  {/if}
</div>

<style>
  div {
    position: absolute;
    inset: 0;
  }
  .rail {
    position: absolute;
  }
</style>
