<script lang="ts">
  // À gauche : les familles, les origines, les caractères (page_sonotheque() des maquettes).
  import { CARACTERES, FAMILLES } from '../../../modele';
  import { Puce, Titre } from '../../composants';
  import { SONOTHEQUE as T } from '../../textes/sonotheque';
  import { ORIGINES } from './catalogue';
  import { sonotheque as s } from './sonotheque.svelte';

  // La batterie ne prend que des kits ; une autre piste, tout le reste.
  const familles = $derived(FAMILLES.filter((f) => (f === 'kits') === s.kits));
</script>

<div class="filtres">
  <div class="familles" role="group" aria-label={T.familles.nom}>
    <button
      type="button"
      class={['famille', { ici: s.famille === '' && !s.voisinage }]}
      aria-pressed={s.famille === '' && !s.voisinage}
      onclick={() => s.choisirFamille('')}
    >
      <span>{T.familles.tous}</span><span class="nombre">{s.comptes.tous}</span>
    </button>
    {#each familles as f (f)}
      <button
        type="button"
        class={['famille', { ici: s.famille === f, vide: !s.comptes.familles[f] }]}
        aria-pressed={s.famille === f}
        onclick={() => s.choisirFamille(f)}
      >
        <span>{T.familles.noms[f]}</span><span class="nombre">{s.comptes.familles[f] ?? 0}</span>
      </button>
    {/each}
  </div>
  <span class="filet"></span>
  <span class="titre"><Titre ton="legende">{T.origine.titre}</Titre></span>
  <div class="puces" role="group" aria-label={T.origine.titre}>
    {#each ORIGINES as o (o)}
      <Puce allumee={s.origines.includes(o)} onclick={() => s.basculerOrigine(o)}>
        {T.origine[o](s.comptes.origines[o])}
      </Puce>
    {/each}
  </div>
  <span class="titre plus"><Titre ton="legende">{T.caractere.titre}</Titre></span>
  <div class="puces" role="group" aria-label={T.caractere.titre}>
    {#each CARACTERES as c (c)}
      <Puce allumee={s.caracteres.includes(c)} onclick={() => s.basculerCaractere(c)}>{T.caractere.noms[c]}</Puce>
    {/each}
  </div>
</div>

<style>
  .filtres {
    width: 178px;
    flex: none;
    box-sizing: border-box;
    padding: 10px;
    border-radius: 11px;
    display: flex;
    flex-direction: column;
    gap: 1px;
    overflow: hidden auto;
    scrollbar-width: none;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .familles {
    display: flex;
    flex-direction: column;
    gap: 1px;
    flex: none;
  }
  .famille {
    height: 32px;
    flex: none;
    padding: 0 10px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 550;
    white-space: nowrap;
  }
  .famille:hover {
    background: var(--releve);
  }
  .famille.ici {
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
    font-weight: 620;
    color: var(--blanc);
  }
  .nombre {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .ici .nombre {
    color: var(--second);
  }
  .vide {
    color: var(--discret);
  }
  .filet {
    height: 1px;
    flex: none;
    margin: 9px 0;
    background: var(--filet);
  }
  .titre {
    padding: 0 2px 7px;
    flex: none;
  }
  .titre.plus {
    padding-top: 14px;
  }
  .puces {
    display: flex;
    flex-wrap: wrap;
    flex: none;
    gap: 5px;
  }
  /* Dans une fenêtre basse, les familles et les puces se tassent : tout reste en vue. */
  @media (max-height: 860px) {
    .filtres {
      padding-block: 7px;
    }
    .famille {
      height: 24px;
    }
    .filet {
      margin: 5px 0;
    }
    .titre {
      padding-bottom: 4px;
    }
    .titre.plus {
      padding-top: 7px;
    }
    .puces :global(button) {
      height: 22px;
      padding: 0 7px;
      font-size: 11px;
    }
  }
  @media (max-width: 1400px) {
    .filtres {
      width: 162px;
      padding: 8px;
    }
  }
</style>
