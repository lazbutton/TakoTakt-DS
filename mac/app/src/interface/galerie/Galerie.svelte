<script lang="ts">
  // La galerie : ses vues se choisissent par l'adresse (#planche, #elements, #Main…).
  import Cadence from './Cadence.svelte';
  import Compo from './compo/Compo.svelte';
  import Elements from './Elements.svelte';
  import EnPlace from './EnPlace.svelte';
  import Grille from './grille/Grille.svelte';
  import Planche from './Planche.svelte';

  let vue = $state(location.hash.slice(1));
</script>

<svelte:window onhashchange={() => (vue = location.hash.slice(1))} />

{#if vue.startsWith('grille-')}
  <!-- La nouvelle interface : une vue par « vue.ts » (grille/vues.ts). -->
  <Grille nom={vue.slice('grille-'.length)} />
{:else if vue.startsWith('compo-')}
  <!-- La fenêtre à deux modes : une vue par « vue.ts » (compo/vues.ts). -->
  <Compo nom={vue.slice('compo-'.length)} />
{:else if vue === 'planche'}
  <Planche />
{:else if vue === 'cadence'}
  <Cadence />
{:else if vue === 'Main' || vue === 'Mixage' || vue === 'Importer'}
  {#key vue}<EnPlace maquette={vue} />{/key}
{:else}
  <Elements />
{/if}
