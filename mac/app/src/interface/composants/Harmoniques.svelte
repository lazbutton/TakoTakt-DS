<script lang="ts">
  // Les harmoniques d'un mélange, chacune à la teinte de l'oscillateur qui la donne.
  import { dessinerHarmoniques, type DonneesHarmoniques } from './dessins';
  import Toile from './Toile.svelte';

  let { etiquette, ...donnees }: DonneesHarmoniques & { etiquette?: string } = $props();
</script>

<Toile dessin={dessinerHarmoniques} donnees={{ ...donnees }} {etiquette} />
