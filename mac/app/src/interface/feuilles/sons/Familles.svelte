<script lang="ts">
  // La colonne de gauche : toutes les familles, chacune avec son compte, puis « Mes sons ». Les familles qui ne vont
  // pas à la piste (les kits hors de la batterie, les instruments sur elle) ne se choisissent pas.
  import { FAMILLES } from '../../../modele';
  import { Icone } from '../../composants/grille';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { SONS_FEUILLE as T } from '../../textes/sons-feuille';
  import { rayonPermis, type Comptes, type Rayon } from './choix';

  interface Props {
    rayon: Rayon;
    comptes: Comptes;
    kits: boolean;
    choisir: (r: Rayon) => void;
  }
  let { rayon, comptes, kits, choisir }: Props = $props();
</script>

{#snippet ligne(r: Rayon, nom: string, n: number, etoile = false)}
  {const permis = $derived(rayonPermis(r, kits))}
  <button
    type="button"
    class={{ ici: r === rayon, etoile }}
    data-rayon={r}
    aria-pressed={r === rayon}
    disabled={!permis}
    title={permis ? undefined : r === 'kits' ? T.kitsSeuls : T.instrumentsAilleurs}
    onclick={() => choisir(r)}
  >
    <span class="nom">
      {#if etoile}<span class="signe"><Icone nom="etoile" taille={14} /></span>{/if}{nom}
    </span>
    <span class="compte">{n}</span>
  </button>
{/snippet}

<nav aria-label={T.familles}>
  {@render ligne('tous', T.tous, comptes.tous)}
  {#each FAMILLES as f (f)}
    {@render ligne(f, SONOTHEQUE.familles.noms[f], comptes.familles[f] ?? 0)}
  {/each}
  <span class="filet"></span>
  {@render ligne('miens', T.miens, comptes.miens, true)}
</nav>

<style>
  nav {
    width: 172px;
    flex: none;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  button {
    height: 32px;
    flex: none;
    box-sizing: border-box;
    padding: 0 10px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 540;
    color: var(--second);
    white-space: nowrap;
  }
  button:hover:enabled {
    background: var(--releve);
  }
  button.ici {
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    color: var(--blanc);
    font-weight: 660;
  }
  button:disabled {
    color: var(--eteint);
    cursor: default;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .signe {
    display: flex;
    color: var(--citron);
  }
  .compte {
    font-size: 11px;
    font-weight: 600;
    color: var(--discret);
  }
  .ici .compte {
    color: var(--second);
  }
  button:disabled .compte {
    color: var(--eteint);
  }
  .filet {
    height: 1px;
    flex: none;
    margin: 8px 6px;
    background: var(--filet);
  }
</style>
