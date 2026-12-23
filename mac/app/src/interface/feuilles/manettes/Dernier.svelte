<script lang="ts">
  // Sous un appareil branché : le dernier message qu'il a envoyé, en clair. Rien tant qu'il n'est pas là.
  import type { NomAppareil } from '../../../modele/manettes';
  import { manettes } from '../../etat/manettes.svelte';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import { direMessage, enHexa } from './message';

  let { appareil }: { appareil: NomAppareil } = $props();

  const T = MANETTES_PAGES.dernier;
  const branche = $derived(manettes.presents[appareil] !== null);
  const dernier = $derived(manettes.derniers[appareil]);
</script>

{#if branche}
  <p data-dernier={appareil}>
    <span class="nom">{T.titre}</span>
    {#if dernier}
      <span>{direMessage(appareil, dernier)}</span>
      <span class="hexa">{enHexa(dernier.octets.slice(0, 8))}</span>
    {:else}
      <span>{T.aucun}</span>
    {/if}
  </p>
{/if}

<style>
  p {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 0;
    font-size: 12px;
    font-weight: 560;
    line-height: 14px;
    color: var(--texte);
    white-space: nowrap;
  }
  .nom {
    color: var(--discret);
  }
  .hexa {
    font-size: 11px;
    color: var(--discret);
  }
</style>
