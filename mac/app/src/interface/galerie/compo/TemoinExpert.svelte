<script lang="ts">
  // Le témoin d'« Expert » (S200), pour essais/app/simple-socle.test.ts : la fenêtre de la vue « Socle », et dans un coin
  // un bouton posé comme le plan le demande à tout ce qu'il cache : {#if modes.expert}, rien d'autre. Il n'est que
  // dans la galerie.
  import { modes } from '../../etat/modes.svelte';
  import EnVraiCompo from './EnVraiCompo.svelte';
  import { vueNommee } from './vues';

  const socle = vueNommee('Socle');
  const NOM = 'Témoin';
</script>

{#if socle}<EnVraiCompo vue={socle} />{/if}
{#if modes.expert}
  <button type="button" class="temoin" data-temoin="expert" aria-label={NOM}></button>
{/if}

<style>
  /* Dans la marge de la fenêtre, sous la bande : il ne recouvre rien. */
  .temoin {
    position: fixed;
    z-index: 9;
    left: 2px;
    bottom: 2px;
    width: 12px;
    height: 12px;
  }
</style>
