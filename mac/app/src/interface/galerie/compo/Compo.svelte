<script lang="ts">
  // Une vue de la fenêtre à deux modes, par son nom (« #compo-Socle ») : la fenêtre en vrai, ou la planche de ses
  // éléments neufs (« #compo-Places »), ou le témoin d'« Expert » (« #compo-TemoinExpert », pour son essai).
  import EnVraiCompo from './EnVraiCompo.svelte';
  import Places from './Places.svelte';
  import TemoinExpert from './TemoinExpert.svelte';
  import { vueNommee } from './vues';

  let { nom }: { nom: string } = $props();
  const vue = $derived(vueNommee(nom));
</script>

{#if nom === 'Places'}
  <Places />
{:else if nom === 'TemoinExpert'}
  <TemoinExpert />
{:else if vue}
  {#key nom}<EnVraiCompo {vue} />{/key}
{/if}
