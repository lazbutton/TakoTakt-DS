<script lang="ts">
  // Une rangée du panneau d'un kit (rangeeDuSon() des planches) : son nom, ce qui le règle, sa valeur.
  import type { Snippet } from 'svelte';

  interface Props {
    nom: string;
    hauteur: number;
    valeur?: string | undefined;
    aide?: string | undefined;
    /** Pourquoi elle ne change rien : grisée, et dite dans sa bulle. */
    pourquoi?: string | undefined;
    children: Snippet;
  }
  let { nom, hauteur, valeur, aide, pourquoi, children }: Props = $props();
</script>

<div
  class={['rangee', { sourde: pourquoi !== undefined }]}
  style:height="{hauteur}px"
  title={pourquoi}
  data-aide={aide}
  data-rangee={nom}
  inert={pourquoi !== undefined}
>
  <span class="nom">{nom}</span>
  {@render children()}
  {#if valeur !== undefined}<span class="valeur">{valeur}</span>{/if}
</div>

<style>
  .rangee {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
  }
  .sourde {
    opacity: 0.45;
  }
  .nom {
    width: 66px;
    flex: none;
    overflow: hidden;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 560;
    color: var(--legende);
  }
  .valeur {
    flex: 1;
    min-width: 0;
    text-align: right;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 620;
    color: var(--texte);
  }
</style>
