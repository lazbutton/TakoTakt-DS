<script lang="ts">
  // Les filtres (grille/SculpterFiltres) : les deux filtres sur le spectre du son, puis l'enveloppe du volume et celle
  // du filtre.
  import { regarder } from '../../../../../../etat/regarder.svelte';
  import { SOURCE } from '../../../../../../textes/sculpter-source';
  import Corps from '../../Corps.svelte';
  import RangeeEnveloppe from './RangeeEnveloppe.svelte';
  import RangeeFiltre from './RangeeFiltre.svelte';

  // Le spectre, derrière les réponses.
  regarder(() => ({ spectres: true }));
</script>

<Corps etiquette={SOURCE.filtres}>
  <RangeeFiltre n={1} />
  <RangeeFiltre n={2} />
  <RangeeEnveloppe prefixe="env_ampli" />
  <RangeeEnveloppe prefixe="env_filtre" />
</Corps>
