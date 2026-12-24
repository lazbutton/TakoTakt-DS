<script lang="ts">
  // Une rangée de réglage du panneau (ligne2() d'outils/maquettes_compo.py) : son nom dans 60 pixels (un verrou en
  // prend plus, pour le nom de sa cible), ce qui le règle, et sa valeur à droite.
  import type { Snippet } from 'svelte';

  interface Props {
    /** Son nom ; sans lui, « etiquette » dit mieux (un verrou). */
    nom?: string;
    etiquette?: Snippet;
    valeur?: string;
    hauteur: number;
    /** La largeur du nom. */
    colonne?: number;
    children: Snippet;
  }
  let { nom, etiquette, valeur, hauteur, colonne = 60, children }: Props = $props();
</script>

<div class="ligne" style:height="{hauteur}px">
  <span class="quoi" style:width="{colonne}px">
    {#if etiquette}{@render etiquette()}{:else}{nom}{/if}
  </span>
  {@render children()}
  <span class="ressort"></span>
  {#if valeur !== undefined}<span class="valeur">{valeur}</span>{/if}
</div>

<style>
  .ligne {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
  }
  .quoi {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: none;
    overflow: hidden;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .ressort {
    flex: 1;
    min-width: 0;
  }
  .valeur {
    white-space: nowrap;
    font-size: 12px;
    font-weight: 620;
    color: var(--texte);
  }
</style>
