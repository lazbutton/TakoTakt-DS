<!-- Tous les sons d'une famille, par leur nom (planche SoundNames). On en touche un, il est pris et s'entend ; la liste
     reste ouverte pour en essayer d'autres. Rien ne défile : au-delà d'une page, leurs numéros, en bas. -->
<script lang="ts">
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { sonotheque } from '../../../../../ecrans/sonotheque/sonotheque.svelte';
  import { ETABLI_PICK as T } from '../../../../../textes/etabli-sound';
  import { largeurFin } from '../../../../lettres';
  import { mesure } from '../../../../mesure.svelte';
  import Mot from '../../../../Mot.svelte';
  import { CONSTELLATIONS, sonsDe } from '../../ciel';
  import { avant } from '../../garde.svelte';
  import { pagesDeNoms } from './noms';

  const { largeur, hauteur, famille }: { largeur: number; hauteur: number; famille: number } = $props();

  const t = $derived(mesure.pour());
  const court = $derived(t.facon === 'court');
  const sons = $derived(sonsDe(CONSTELLATIONS[famille] ?? ''));
  const pris = $derived(sonotheque.deLaPiste(atelier.projet, atelier.piste)?.son.id ?? '');
  const colonnes = $derived(t.facon === 'debout' ? 3 : 4);
  const m = $derived(pagesDeNoms(sons.length, colonnes, hauteur, court ? 44 : 56));
  /** La page qu'on a demandée, pour cette famille ; sinon celle du son qu'on a. */
  let voulue = $state.raw<{ readonly famille: number; readonly page: number } | null>(null);
  const page = $derived(
    Math.min(
      voulue?.famille === famille
        ? voulue.page
        : Math.floor(
            Math.max(
              sons.findIndex((e) => e.son.id === pris),
              0,
            ) / m.parPage,
          ),
      m.pages - 1,
    ),
  );
  const vus = $derived(sons.slice(page * m.parPage, (page + 1) * m.parPage));

  const numeros = $derived([...Array(m.pages).keys()]);

  const r = $derived(court ? 2 : 3);
  const cellule = $derived(largeur / colonnes);
  /** Un nom trop long pour sa colonne s'écrit plus petit. */
  const k = (nom: string): number => Math.min(court ? 1.7 : 2.3 * t.z, (cellule - 12) / (largeurFin(nom, r) + 2));
</script>

<div class="noms" style:height="{hauteur}px">
  <div class="sons" role="listbox" aria-label={T.dire.sons} style:grid-template-columns="repeat({colonnes}, 1fr)">
    {#each vus as e (e.son.id)}
      {const la = $derived(e.son.id === pris)}
      <button
        type="button"
        role="option"
        aria-selected={la}
        aria-label={e.son.nom}
        data-son={e.son.id}
        style:height="{m.rang}px"
        onclick={() => void avant.prendre(e)}
      >
        <Mot texte={e.son.nom} {r} k={k(e.son.nom)} gris={la ? 15 : 8} />
      </button>
    {/each}
  </div>
  {#if m.pages > 1}
    <div class="pages" role="tablist" aria-label={T.dire.pages} style:height="{m.rang}px">
      {#each numeros as i (i)}
        <button
          type="button"
          role="tab"
          aria-selected={i === page}
          aria-label={T.dire.page(i + 1)}
          onclick={() => (voulue = { famille, page: i })}
        >
          <Mot texte={String(i + 1)} k={court ? 2.1 : 2.4 * t.z} gris={i === page ? 15 : 7} />
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .noms {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
  }
  .sons {
    display: grid;
    align-content: start;
  }
  button {
    display: grid;
    place-items: center;
    min-width: 0;
  }
  button:hover {
    filter: brightness(1.8);
  }
  .pages {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 8px;
  }
  .pages button {
    width: 56px;
    height: 44px;
  }
</style>
