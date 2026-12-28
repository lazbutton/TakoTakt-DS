<!--
  Une feuille de la fenêtre d'avant (../feuilles/), par-dessus la nouvelle, tant que celle-ci n'a pas la sienne : un
  morceau neuf, l'import de la DS, l'export, les réglages. Elle garde son dessin. À retirer avec la dernière (S660).
-->
<script lang="ts">
  import '../modes/teintes.css';

  import { untrack } from 'svelte';

  import { atelier } from '../etat/atelier.svelte';
  import { lieux } from '../etat/lieux.svelte';
  import { modes } from '../etat/modes.svelte';
  import { feuilleNommee, feuillePleine } from '../modes/feuilles';

  const feuille = $derived(lieux.feuille);
  const Feuille = $derived(feuille === null ? undefined : feuilleNommee(feuille.nom));
  const pleine = $derived(feuille !== null && feuillePleine(feuille.nom));
  let voile: HTMLElement | undefined = $state();

  // Celles qui se posent près d'un bouton lisent la taille de la fenêtre d'avant, qui n'est pas là pour la dire.
  modes.mesurer(window.innerWidth, window.innerHeight);
  // Elle prend le focus : ses touches sont à elle.
  $effect(() => {
    if (feuille !== null) untrack(() => voile?.focus());
  });
  // Revenu au morceau sans rien choisir au départ : ce qu'on avait dit abandonner se redemandera.
  $effect(() => {
    if (feuille === null) atelier.reprendreLaPlace();
  });
  $effect(() => () => atelier.reprendreLaPlace());
</script>

<svelte:window onresize={() => modes.mesurer(window.innerWidth, window.innerHeight)} />

{#if feuille !== null && Feuille !== undefined}
  <div class="grille fenetre modes">
    <!-- Un clic sur le voile, hors de la feuille, la ferme ; au clavier, c'est Échap. -->
    <div
      class={['voile', { pleine }]}
      role="presentation"
      tabindex="-1"
      data-feuille={feuille.nom}
      bind:this={voile}
      onclick={(e) => {
        if (e.target === e.currentTarget && !pleine) lieux.fermer();
      }}
    >
      <Feuille />
    </div>
  </div>
{/if}

<style>
  .fenetre {
    position: absolute;
    inset: 0;
    z-index: 3;
  }
  .voile {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgb(0 0 0 / 0.72);
    outline: none;
  }
  /* Celle qui prend toute la fenêtre laisse leur place aux trois feux. */
  .voile.pleine {
    align-items: stretch;
    justify-content: stretch;
    padding-top: 52px;
    background: var(--ecran);
  }
</style>
