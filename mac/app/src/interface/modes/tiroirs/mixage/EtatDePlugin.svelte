<script lang="ts">
  // Ce qu'on fait d'un plugin posé, partout où l'on montre ses réglages (S223) : « Open », sa fenêtre à lui, et à côté où il
  // en est. Qui manque ou ne se charge pas n'a pas de fenêtre : il le dit à la place.
  import type { PluginPose } from '../../../../modele';
  import { Bouton } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { SIMPLE_PLUGINS } from '../../../textes/simple-plugins';

  interface Props {
    tranche: number;
    rang: number;
    plugin: PluginPose;
    hauteur?: number;
  }
  let { tranche, rang, plugin, hauteur = 32 }: Props = $props();

  const T = SIMPLE_PLUGINS.etats;
  const etat = $derived(atelier.plugins.etat(tranche, rang, plugin.id));
  const dit = $derived.by(() => {
    const pourquoi = atelier.plugins.pourquoi(tranche, rang, plugin.id);
    if (etat === 'refuse') return T.refuse(pourquoi);
    if (etat === 'ecarte') return T.ecarte(pourquoi);
    if (etat === 'la') return atelier.plugins.ouverte(tranche, rang) ? T.ouverte : T.la;
    return T[etat];
  });
</script>

<div class="etat" data-plugin={etat}>
  {#if etat === 'la'}
    <Bouton
      {hauteur}
      etiquette={SIMPLE_PLUGINS.ouvrirLe(plugin.nom || SIMPLE_PLUGINS.sansNom)}
      data-aide="plugins-ouvrir"
      onclick={() => atelier.plugins.ouvrir(tranche, rang)}
    >
      {SIMPLE_PLUGINS.ouvrir}
    </Bouton>
  {/if}
  <span role="status" title={dit}>{dit}</span>
</div>

<style>
  .etat {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  span {
    min-width: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    color: var(--legende);
  }
  [data-plugin='refuse'] span,
  [data-plugin='ecarte'] span,
  [data-plugin='manque'] span {
    color: var(--second);
  }
</style>
