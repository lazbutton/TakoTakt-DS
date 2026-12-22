<script lang="ts">
  // La ligne du haut d'une page qui n'est pas celle d'une piste : Mixage, Importer (tete_page() des
  // maquettes). Ce qu'elle a à droite se pose dedans.
  import type { Snippet } from 'svelte';

  let { titre, children }: { titre: string; children?: Snippet } = $props();
</script>

<div class="entete">
  <h1>{titre}</h1>
  {@render children?.()}
</div>

<style>
  .entete {
    height: 56px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 22px;
  }
  h1 {
    position: relative;
    margin: 0 auto 0 0;
    height: 56px;
    padding: 0 2px;
    display: flex;
    align-items: center;
    font-size: 15px;
    font-weight: 620;
    white-space: nowrap;
    color: var(--blanc);
  }
  h1::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 8px;
    height: 3px;
    border-radius: 2px;
    background: var(--piste);
  }
</style>
