<script lang="ts">
  // Une table d'ondes en relief ; l'image qu'on entend est allumée.
  import { dessinerRelief, type DonneesRelief } from './dessins';
  import Toile from './Toile.svelte';

  let { etiquette, ...donnees }: DonneesRelief & { etiquette?: string } = $props();
</script>

<Toile dessin={dessinerRelief} donnees={{ ...donnees }} {etiquette} />
