<script lang="ts">
  // Le haut de la colonne de droite : la forme et le nom du son qu'on regarde (celui qu'on écoute, sinon celui de la
  // piste), sa famille, ses deux mots, sa version (DS ou Poussé, s'il en a deux), « Garder dans mes sons » et
  // « Choisir ». Garder et la version sont ceux de la Sonothèque.
  import { Bouton, Icone, Puce, Segments } from '../../composants/grille';
  import { entreeDe } from '../../ecrans/sonotheque/catalogue';
  import { sonotheque } from '../../ecrans/sonotheque/sonotheque.svelte';
  import { SONOTHEQUE } from '../../textes/sonotheque';
  import { SONS_COMPLET as T } from '../../textes/sons-complet';
  import type { ChoixDeSon } from '../sons/choix.svelte';
  import Forme from '../sons/Forme.svelte';
  import { colonnes } from '../sons/formes';

  interface Props {
    choix: ChoixDeSon;
    /** La largeur de la colonne : étroite, « Garder » perd ses mots, puis la famille sa puce. */
    largeur: number;
  }
  let { choix, largeur }: Props = $props();

  const FAMILLES_DITES: Readonly<Record<string, string>> = SONOTHEQUE.familles.noms;
  const depart = $derived(sonotheque.depart);
  const son = $derived(depart.son);
  const entree = $derived(depart.id === '' ? null : entreeDe(sonotheque.entrees, depart.id));
  const forme = $derived(colonnes(sonotheque.index.find((s) => s.id === depart.id)?.forme ?? entree?.son.forme ?? []));
  const famille = $derived(FAMILLES_DITES[son.famille] ?? '');
  const mots = $derived(entree?.son.description || son.description);
  const pousse = $derived(entree !== null && entree.pousse !== null && depart.id === entree.pousse.id);
  // Avec ses deux versions à choisir, la ligne a moins de place : le nom du son passe avant.
  const deux = $derived(entree !== null && entree.pousse !== null);
  const etroite = $derived(largeur < 600 || (deux && largeur < 760));
  const sansPuce = $derived(deux && largeur < 600);
</script>

<div class="son">
  <div class="forme"><Forme valeurs={forme} largeur={48} hauteur={26} /></div>
  <div class="dit">
    <div class="titre">
      <span class="nom" title={son.nom}>{son.nom}</span>
      {#if famille !== '' && !sansPuce}<Puce teintee hauteur={20} corps={10}>{famille}</Puce>{/if}
    </div>
    <span class="mots">{[mots, T.dansLaBoucle].filter((m) => m !== '').join(' · ')}</span>
  </div>
  {#if entree !== null && entree.pousse !== null}
    <Segments
      etiquette={T.versions}
      noms={[T.ds, T.pousse]}
      choisi={pousse ? 1 : 0}
      hauteur={26}
      choisir={(rang) => choix.choisirVersion(entree, rang === 1)}
    />
  {/if}
  <Bouton hauteur={34} corps={12} etiquette={T.garder} onclick={() => sonotheque.garder()}>
    <span class="signe"><Icone nom="etoile" taille={15} /></span>{etroite ? T.garderCourt : T.garder}
  </Bouton>
  <span class="choisir">
    <Bouton icone="coche" hauteur={34} corps={14} plein onclick={() => void choix.choisir()}>{T.choisir}</Bouton>
  </span>
</div>

<style>
  .son {
    flex: none;
    height: 48px;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .forme {
    width: 64px;
    height: 48px;
    flex: none;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--piste);
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
  }
  .dit {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .nom,
  .mots {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nom {
    font-size: 20px;
    font-weight: 740;
    color: var(--blanc);
  }
  .mots {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .signe {
    display: flex;
  }
  .choisir {
    flex: none;
    display: flex;
  }
  .choisir :global(button) {
    width: 110px;
  }
</style>
