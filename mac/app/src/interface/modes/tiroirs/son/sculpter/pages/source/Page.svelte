<script lang="ts">
  // La source (grille/SculpterSource) : les trois oscillateurs, chacun sous son onde ou sa table en relief, puis le
  // mélange sous ses harmoniques.
  import { SOURCE } from '../../../../../../textes/sculpter-source';
  import Corps from '../../Corps.svelte';
  import Melange from './Melange.svelte';
  import Oscillateur from './Oscillateur.svelte';
</script>

<Corps etiquette={SOURCE.source}>
  {#each [1, 2, 3] as const as n (n)}<Oscillateur {n} />{/each}
  <Melange />
</Corps>
