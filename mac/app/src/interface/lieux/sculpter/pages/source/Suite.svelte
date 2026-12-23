<script lang="ts">
  // Une rangée qui a une seconde face : un bouton sous son nom montre les réglages qui ne tiennent pas dans ses huit
  // places. La face est gardée avec le projet. Rangee.svelte n'a pas de place pour ce bouton : il est posé par-dessus,
  // dans le bas de la colonne du nom.
  import type { Snippet } from 'svelte';

  import { SOURCE } from '../../../../textes/sculpter-source';

  interface Props {
    children: Snippet;
    nom: string;
    /** Combien de réglages sont derrière ; 0 : pas de bouton. */
    cachees: number;
    ouverte: boolean;
    basculer: () => void;
  }
  let { children, nom, cachees, ouverte, basculer }: Props = $props();
  const T = SOURCE.face;
</script>

<div class="avec-suite">
  {@render children()}
  {#if cachees > 0}
    <button
      type="button"
      class="suite"
      aria-label={ouverte ? T.revenir(nom) : T.ouvrir(nom)}
      aria-pressed={ouverte}
      onclick={basculer}
    >
      {ouverte ? T.retour : T.plus(cachees)}
    </button>
  {/if}
</div>

<style>
  .avec-suite {
    position: relative;
    flex: 1 1 128px;
    max-height: 128px;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .suite {
    position: absolute;
    left: 8px;
    bottom: 6px;
    height: 18px;
    padding: 0 6px;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 640;
    white-space: nowrap;
    color: var(--legende);
  }
  .suite:hover {
    background: var(--releve);
    color: var(--texte);
  }
  .suite[aria-pressed='true'] {
    background: var(--releve);
    color: var(--blanc);
  }
  @media (min-height: 960px) {
    .avec-suite {
      max-height: 184px;
    }
  }
  @media (max-height: 820px) {
    .suite {
      bottom: 2px;
    }
  }
</style>
