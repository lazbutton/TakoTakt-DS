<script lang="ts">
  // Le nom des rangées, à gauche de la grille (noms2() des maquettes) : une note, son rôle dans l'accord, ou un fût. Un
  // clic sur le nom d'un fût le coupe ; avec Option, on n'écoute que lui.
  import { Icone } from '../../../composants/grille';
  import { modes } from '../../../etat/modes.svelte';
  import { COMPO_GRILLE } from '../../../textes/compo-grille';
  import { ecriture } from './ecriture.svelte';

  const T = COMPO_GRILLE;
  const genre = $derived(ecriture.grille.genre);
  const d = $derived(ecriture.disposition);
  /** La rangée du pas tenu ; un accord les prend toutes. */
  const ici = $derived(ecriture.cadres.length === 1 ? ecriture.cadres[0]?.r : null);
  const deux = $derived(genre !== 'melodie' && genre !== 'arpege');
</script>

<div
  class={['noms', { deux, grand: modes.taille.grand, petit: d.ph < 36, serre: d.ph < 26 }]}
  style:width="{modes.taille.nomsDesRangees}px"
  style:gap="{d.ecart}px"
>
  {#each ecriture.noms as r, i (i)}
    {#if genre === 'batterie'}
      {const coupe = $derived(ecriture.estCoupe(i))}
      <button
        type="button"
        class={['nom', 'fut', { ici: ici === i, eteint: ecriture.eteintes[i] }]}
        style:height="{d.ph}px"
        aria-label={T.couperFut(r.court)}
        aria-pressed={coupe}
        title={T.couperDit}
        onclick={(e) => (e.altKey ? ecriture.isolerLeFut(i) : ecriture.couperLeFut(i))}
      >
        {#if coupe}<span class="coupe"><Icone nom="coupe" taille={13} /></span>{/if}
        <span class="mots"><span class="court">{r.court}</span><span class="long">{r.long}</span></span>
      </button>
    {:else}
      <div
        class={[
          'nom',
          { ici: ici === i, tonique: r.tonique, dehors: ecriture.grille.toutes && !ecriture.grille.dansLaGamme(i) },
        ]}
        style:height="{d.ph}px"
        aria-hidden="true"
      >
        <span class="mots"><span class="court">{r.court}</span><span class="long">{r.long}</span></span>
      </div>
    {/if}
  {/each}
</div>

<style>
  .noms {
    flex: none;
    display: flex;
    flex-direction: column;
  }
  .nom {
    flex: none;
    min-width: 0;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 7px;
    white-space: nowrap;
  }
  .mots {
    display: flex;
    align-items: baseline;
    gap: 1px;
  }
  .court {
    font-size: 14px;
    font-weight: 560;
    color: var(--second);
  }
  .petit .court {
    font-size: 12.5px;
  }
  .serre .court {
    font-size: 11px;
  }
  .long {
    font-size: 10.5px;
    font-weight: 550;
    color: var(--legende);
  }
  .tonique .court {
    font-weight: 720;
    color: var(--blanc);
  }
  .ici .court {
    color: var(--blanc);
  }
  .dehors .court,
  .dehors .long {
    color: var(--discret);
  }
  /* Deux lignes : un fût et son modèle, un degré et sa note. */
  .deux .mots {
    flex-direction: column;
    align-items: flex-end;
    gap: 0;
    line-height: 1.25;
  }
  .deux .court {
    font-weight: 720;
  }
  .deux .long {
    font-weight: 500;
  }
  .deux.serre .long {
    display: none;
  }
  .fut .court {
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
  }
  .grand .fut .court {
    font-size: 14px;
  }
  .grand .fut .long {
    font-size: 11.5px;
  }
  .fut:hover .court {
    color: var(--blanc);
  }
  .fut.ici .court {
    font-weight: 700;
    color: var(--blanc);
  }
  .fut.eteint .court,
  .fut.eteint .long {
    color: var(--discret);
  }
  .coupe {
    color: var(--rouge);
  }
</style>
