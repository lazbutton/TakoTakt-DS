<script lang="ts">
  // Au-dessus des scènes : leur titre, et combien il y en a. Quand un contrôleur les lance, il est nommé.
  import { Cap, Etiquette } from '../../../../composants/grille';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { JOUER } from '../../../../textes/jouer';
  import { SCENES_A_L_ECRAN } from '../../../../etendue';

  let { n, largeur }: { n: number; largeur: number } = $props();

  const T = JOUER.scenes;
  const M = JOUER.manettes;
  const manette = $derived.by(() => {
    const { apc, minilab, reperes } = lieux.manettes;
    if (!reperes) return '';
    return apc && minilab ? M.scenes : apc ? M.scenesApc : minilab ? M.scenesMinilab : '';
  });
</script>

<div style:width="{largeur}px">
  <Cap>{T.titre}</Cap><span class="compte">{T.compte(n, SCENES_A_L_ECRAN)}</span>
  {#if manette !== ''}<Etiquette gauche={0}>{manette}</Etiquette>{/if}
</div>

<style>
  div {
    position: relative;
    height: 46px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .compte {
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
</style>
