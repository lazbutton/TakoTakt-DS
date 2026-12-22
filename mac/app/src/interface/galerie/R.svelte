<script lang="ts">
  // Une cellule de la galerie, branchée sur son état.
  import type { ComponentProps } from 'svelte';

  import { Cellule } from '../composants';
  import { etat } from './etat.svelte';

  let { id, v, ...reste }: Omit<ComponentProps<typeof Cellule>, 'valeur' | 'changer'> & { v?: number } = $props();
  // La valeur de départ, celle de la maquette.
  // svelte-ignore state_referenced_locally
  if (v !== undefined) etat.valeurs[id] = v;
</script>

<Cellule {id} valeur={etat.lire(id)} changer={(x, g) => etat.changer(id, x, g)} {...reste} />
