<!--
  L'effet de la place choisie d'une chaîne : son dessin à lui et ses quatre molettes (pupitre/effets.ts). Une place vide
  propose d'en mettre un ; un plugin, venu du Mac, dit son nom, éteint : il ne se règle ni ne s'ôte ici.
-->
<script lang="ts">
  import { atelier } from '../../../etat/atelier.svelte';
  import { etabli } from '../../../etat/etabli.svelte';
  import { CHAINE as T } from '../../../textes/etabli-effects';
  import Brique from '../../Brique.svelte';
  import Mot from '../../Mot.svelte';
  import type { Pose } from '../../places';
  import { feuilleDe, placeDe, type Chaine } from './gestes';
  import { effetDe, estUnPlugin, molettesDe, nomDe } from './loi';
  import { pageDeLaPlace } from './pages';

  interface Props {
    chaine: Chaine;
    pose: Pose;
    /** Son nom sur la page. */
    id: string;
  }
  const { chaine, pose, id }: Props = $props();

  const projet = $derived(atelier.essai ?? atelier.projet);
  const place = $derived(placeDe(chaine));
  const effet = $derived(effetDe(projet, chaine.tranche, place));
  const plugin = $derived(estUnPlugin(effet));
  const page = $derived(pageDeLaPlace(projet, chaine.tranche, place));
  const k = $derived(Math.min(2.8, pose.largeur / 150));
</script>

{#if effet === null}
  <button
    type="button"
    class="ajouter"
    aria-label={T.ajouter}
    data-effet=""
    style:width="{pose.largeur}px"
    style:height="{pose.hauteur}px"
    onclick={() => etabli.ouvrir(feuilleDe(chaine))}
  >
    <Mot texte={T.ajouter} {k} gris={12} cadre propose />
  </button>
{:else}
  <div class="effet" data-effet={effet.sorte}>
    <Brique
      {id}
      {page}
      molettes={molettesDe(projet, chaine.tranche, place, (a, v, g) => atelier.regler(a, v, g))}
      largeur={pose.largeur}
      ou={pose.ou}
      lueur={plugin ? 0.4 : 1}
      dire={plugin ? `${nomDe(effet)}, ${T.surLeMac}` : nomDe(effet)}
    />
    {#if plugin}<span class="ailleurs"><Mot texte={T.surLeMac} {k} gris={11} /></span>{/if}
  </div>
{/if}

<style>
  .ajouter,
  .effet {
    display: grid;
    place-items: center;
    position: relative;
  }
  .ajouter:hover {
    filter: brightness(1.5);
  }
  .ailleurs {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 12%;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
</style>
