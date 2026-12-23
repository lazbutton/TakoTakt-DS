<script lang="ts">
  // La galerie : ses vues se choisissent par l'adresse (#planche, #elements, #Main…).
  import Cadence from './Cadence.svelte';
  import Elements from './Elements.svelte';
  import EnPlace from './EnPlace.svelte';
  import EnVrai from './EnVrai.svelte';
  import Grille from './grille/Grille.svelte';
  import Planche from './Planche.svelte';

  let vue = $state(location.hash.slice(1));
</script>

<svelte:window onhashchange={() => (vue = location.hash.slice(1))} />

{#if vue.startsWith('grille-')}
  <!-- La nouvelle interface : une vue par « vue.ts » (grille/vues.ts). -->
  <Grille nom={vue.slice('grille-'.length)} />
{:else if vue === 'planche'}
  <Planche />
{:else if vue === 'cadence'}
  <Cadence />
{:else if vue === 'cadre-Main'}
  <EnVrai maquette="Main" />
{:else if vue === 'cadre-Importer'}
  <EnVrai maquette="Importer" />
{:else if vue === 'cadre-Pas'}
  <EnVrai maquette="Pas" />
{:else if vue === 'cadre-Motif'}
  <EnVrai maquette="Motif" />
{:else if vue === 'cadre-Modulation'}
  <EnVrai maquette="Modulation" />
{:else if vue === 'cadre-Batterie'}
  <EnVrai maquette="Batterie" />
{:else if vue === 'cadre-Effets'}
  <EnVrai maquette="Effets" />
{:else if vue === 'cadre-Mixage'}
  <EnVrai maquette="Mixage" />
{:else if vue === 'cadre-Sonotheque'}
  <EnVrai maquette="Sonotheque" />
{:else if vue === 'Main' || vue === 'Mixage' || vue === 'Importer'}
  {#key vue}<EnPlace maquette={vue} />{/key}
{:else}
  <Elements />
{/if}
