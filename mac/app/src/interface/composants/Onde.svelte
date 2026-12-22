<script lang="ts">
  // Une onde dans son écran, et les voix de son unisson derrière elle.
  import { dessinerOnde, type DonneesOnde } from './dessins';
  import Toile from './Toile.svelte';

  let { etiquette, ...donnees }: DonneesOnde & { etiquette?: string } = $props();
</script>

<Toile dessin={dessinerOnde} donnees={{ ...donnees }} {etiquette} />
