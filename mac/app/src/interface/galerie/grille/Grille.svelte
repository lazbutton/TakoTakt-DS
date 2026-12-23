<script lang="ts">
  // Une vue de la nouvelle interface, par son nom (« #grille-Main ») : la planche du système, ou la fenêtre en vrai.
  import EnVraiGrille from './EnVraiGrille.svelte';
  import Systeme from './Systeme.svelte';
  import { vueNommee } from './vues';

  let { nom }: { nom: string } = $props();
  const vue = $derived(vueNommee(nom));
  // La planche du système n'attend rien : elle est posée dès qu'elle est dessinée.
  $effect(() => {
    if (nom === 'Systeme') document.documentElement.dataset['posee'] = 'oui';
  });
</script>

{#if nom === 'Systeme'}
  <Systeme />
{:else if vue}
  {#key nom}<EnVraiGrille {vue} />{/key}
{/if}
