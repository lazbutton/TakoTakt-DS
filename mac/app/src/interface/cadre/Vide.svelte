<script lang="ts">
  // La place d'un écran qui n'est pas encore là : un mot. Dans un projet vide, de quoi commencer.
  import { Bouton } from '../composants';
  import { atelier } from '../etat/atelier.svelte';
  import { CADRE } from '../textes/cadre';

  let { mot }: { mot: string } = $props();
  const neuf = $derived(atelier.fichier === null && atelier.projet.origine === null && !atelier.modifie);
</script>

<div>
  {#if neuf}
    <span class="gestes">
      <Bouton icone="console" hauteur={34} plein teinte="rose" onclick={() => atelier.aller('importer')}>
        {CADRE.depart.importer}
      </Bouton>
      <Bouton icone="dossier" hauteur={34} onclick={() => void atelier.ouvrir()}>{CADRE.depart.ouvrir}</Bouton>
    </span>
  {/if}
  <p>{mot}</p>
</div>

<style>
  div {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    border-radius: 11px;
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .gestes {
    display: flex;
    gap: 8px;
  }
  p {
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--legende);
  }
</style>
