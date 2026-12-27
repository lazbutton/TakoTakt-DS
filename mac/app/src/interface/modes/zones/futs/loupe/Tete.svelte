<script lang="ts">
  // Le trait de lecture qui passe dans la loupe. À lui seul : il bouge à chaque image, et rien d'autre n'a à se refaire.
  import { loupe } from './loupe.svelte';
</script>

{#if loupe.tete !== null}<i style:transform="translateX({loupe.tete - 1}px)"></i>{/if}

<style>
  i {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--vert);
    pointer-events: none;
  }
</style>
