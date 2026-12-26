<script lang="ts">
  // ‹ le nom, et d'où il vient › : celui du fût, ou celui du kit, qu'on touche pour les voir tous.
  import { BoutonNu } from '../../../composants/grille';

  interface Props {
    nom: string;
    dessous: string;
    precedent: string;
    suivant: string;
    voisin: (sens: 1 | -1) => void;
    ouvrir?: { readonly etiquette: string; readonly ouvert: boolean; readonly faire: () => void } | undefined;
  }
  let { nom, dessous, precedent, suivant, voisin, ouvrir }: Props = $props();
</script>

{#snippet dit()}
  <span class="nom">{nom}</span>
  <span class="dessous">{dessous}</span>
{/snippet}

<div class="rang">
  <span data-aide="futs-voisin"><BoutonNu icone="gauche" etiquette={precedent} onclick={() => voisin(-1)} /></span>
  {#if ouvrir}
    <button
      type="button"
      class="dit"
      aria-label={ouvrir.etiquette}
      aria-expanded={ouvrir.ouvert}
      data-aide="futs-nom-du-kit"
      onclick={ouvrir.faire}
    >
      {@render dit()}
    </button>
  {:else}
    <div class="dit" data-nom-du-son>{@render dit()}</div>
  {/if}
  <span data-aide="futs-voisin"><BoutonNu icone="droite" etiquette={suivant} onclick={() => voisin(1)} /></span>
</div>

<style>
  .rang {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
    height: 40px;
  }
  .dit {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 40px;
    border-radius: 10px;
    line-height: 1.25;
  }
  button.dit:hover {
    background: color-mix(in srgb, var(--releve) 60%, transparent);
  }
  .nom,
  .dessous {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nom {
    font-size: 17px;
    font-weight: 710;
    color: var(--blanc);
  }
  .dessous {
    font-size: 11.5px;
    font-weight: 520;
    color: var(--legende);
  }
</style>
