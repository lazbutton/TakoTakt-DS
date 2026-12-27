<script lang="ts">
  // À gauche des accords, une mélodie montre une autre octave. Ailleurs, la place est vide.
  import { Icone } from '../../../composants/grille';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPOSER } from '../../../textes/composer';
  import { ecriture } from './ecriture.svelte';
  import { OCTAVE } from './grille';
</script>

<div class="octaves" style:width="{modes.taille.nomsDesRangees}px">
  {#if ecriture.grille.genre === 'melodie'}
    {#each [{ nom: 'bas', dit: COMPOSER.octaveBas, de: -OCTAVE }, { nom: 'haut', dit: COMPOSER.octaveHaut, de: OCTAVE }] as const as o (o.nom)}
      <button type="button" aria-label={o.dit} title={o.dit} onclick={() => ecriture.monter(o.de)}>
        <Icone nom={o.nom} taille={12} />
      </button>
    {/each}
  {/if}
</div>

<style>
  .octaves {
    height: 22px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
  }
  button {
    width: 24px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: var(--discret);
  }
  button:hover {
    background: var(--releve);
    color: var(--texte);
  }
</style>
