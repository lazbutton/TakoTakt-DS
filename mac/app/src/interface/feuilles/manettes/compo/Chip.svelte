<script lang="ts">
  // Une commande d'un contrôleur, nommée dans une phrase (chip() des maquettes).
  import { Icone } from '../../../composants/grille';
  import type { Touche } from './geste';

  let { touche }: { touche: Touche } = $props();
</script>

<span
  class={{ plein: touche.plein }}
  role={touche.icone ? 'img' : undefined}
  aria-label={touche.icone ? touche.texte : undefined}
  style:--sienne={touche.teinte ? `var(--${touche.teinte})` : undefined}
>
  {#if touche.icone}<Icone nom={touche.icone} taille={12} epaisseur={2} />{:else}{touche.texte}{/if}
</span>

<style>
  span {
    display: inline-flex;
    flex: none;
    box-sizing: border-box;
    min-width: 22px;
    height: 22px;
    align-items: center;
    justify-content: center;
    padding: 0 7px;
    border-radius: 6px;
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--bord);
    color: var(--sienne, var(--texte));
    font-size: 11px;
    font-weight: 720;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .plein {
    background: var(--blanc);
    box-shadow: none;
    color: var(--nuit);
  }
</style>
