<script lang="ts">
  // « Song | Drums » : le panneau du live de tout le morceau, ou celui des fûts de la batterie. Le même des deux côtés.
  import { enTeinte, Segments } from '../../../composants/grille';
  import { futs } from '../../../etat/futs.svelte';
  import { FUTS_LIVE as T } from '../../../textes/futs-live';
</script>

<span style={enTeinte('cyan')} data-aide="futs-live-lequel" data-lequel>
  <Segments
    etiquette={T.lequel}
    noms={T.panneaux}
    choisi={futs.panneau ? 1 : 0}
    choisir={(i) => (futs.panneau = i === 1)}
    hauteur={28}
    corps={12}
  />
</span>
