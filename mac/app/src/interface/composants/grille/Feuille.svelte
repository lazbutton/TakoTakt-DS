<script lang="ts">
  // Une feuille : ce qui se pose par-dessus la fenêtre, devant son voile (feuille_sons(), feuille_export() des
  // maquettes). La fenêtre pose le voile et la centre ; la feuille dit sa largeur, et sa hauteur si elle en a une.
  // Dans une fenêtre plus petite qu'elle, elle se tasse et défile.
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet;
    /** Ce que lit un lecteur d'écran : « Choisir un son ». */
    etiquette: string;
    largeur: number;
    hauteur?: number | undefined;
    /** Sa marge intérieure, telle que l'écrit une feuille de style. */
    marge?: string;
    /** L'écart entre ses rangées. */
    ecart?: number;
  }
  let { children, etiquette, largeur, hauteur, marge = '20px', ecart = 16 }: Props = $props();
</script>

<div
  class="feuille"
  role="dialog"
  aria-modal="true"
  aria-label={etiquette}
  style:width="{largeur}px"
  style:height={hauteur === undefined ? undefined : `${hauteur}px`}
  style:padding={marge}
  style:gap="{ecart}px"
>
  {@render children()}
</div>

<style>
  .feuille {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    max-width: calc(100% - 24px);
    max-height: calc(100% - 24px);
    overflow: auto;
    border-radius: 18px;
    background: var(--facade);
    box-shadow:
      0 24px 80px color-mix(in srgb, var(--nuit) 60%, transparent),
      inset 0 0 0 1px var(--bord);
  }
</style>
