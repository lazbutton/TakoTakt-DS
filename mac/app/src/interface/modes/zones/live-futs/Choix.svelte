<script lang="ts">
  // « Song | Drums », en tête du panneau de droite du Live : les effets sur tout le morceau, ou les fûts de la batterie.
  import { BATTERIE } from '../../../../modele';
  import { Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';

  let { hauteur = 28 }: { hauteur?: number } = $props();
</script>

<div data-aide="futs-live-cotes">
  <Segments
    noms={T.cotes}
    choisi={futs.panneau ? 1 : 0}
    choisir={(i) => (futs.panneau = i === 1)}
    etiquette={T.cotesDit}
    teinte={futs.panneau ? (atelier.teinteDe(BATTERIE) ?? 'cyan') : undefined}
    neutre={!futs.panneau}
    {hauteur}
    corps={12}
  />
</div>
