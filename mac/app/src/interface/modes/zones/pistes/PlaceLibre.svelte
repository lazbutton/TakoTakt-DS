<script lang="ts">
  // Une place libre (place_vide() des maquettes) : un clic, ou son bouton sur l'APC, et la piste se choisit. Blanche
  // tant que « Nouvelle piste » est ouverte pour elle.
  import { Icone } from '../../../composants/grille';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import { bande } from './bande.svelte';
  import type { Disposition } from './geometrie';

  /** « d » : sa largeur et sa hauteur ; sans lui, elle remplit ce qu'on lui donne (le tiroir du mixage). */
  let { place, d }: { place: number; d?: Pick<Disposition, 'largeur' | 'hauteur'> | undefined } = $props();
  const demandee = $derived(bande.nouvelle?.place === place);
</script>

<button
  type="button"
  class={{ demandee }}
  data-place={place}
  aria-label={T.ajouter(place)}
  aria-haspopup="dialog"
  style:width={d === undefined ? '100%' : `${d.largeur}px`}
  style:height={d === undefined ? '100%' : `${d.hauteur}px`}
  onclick={() => bande.demander(place)}
>
  <Icone nom="plus" taille={18} /><span>{T.libre(place)}</span>
</button>

<style>
  button {
    box-sizing: border-box;
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1.5px dashed var(--creux);
    border-radius: 12px;
    color: var(--discret);
  }
  button:hover {
    border-color: var(--eteint);
    color: var(--texte);
  }
  .demandee {
    border-color: var(--blanc);
    background: var(--panneau);
    color: var(--blanc);
  }
  span {
    font-size: 11.5px;
    font-weight: 600;
  }
</style>
