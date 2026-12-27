<script lang="ts">
  // Le spectre d'une tranche (ou de toutes, empilées), et la courbe de son égaliseur.
  import { dessinerSpectre, type DonneesSpectre } from './dessins';
  import Toile from './Toile.svelte';

  let { etiquette, ...donnees }: DonneesSpectre & { etiquette?: string } = $props();
</script>

<Toile dessin={dessinerSpectre} donnees={{ ...donnees }} {etiquette} />
