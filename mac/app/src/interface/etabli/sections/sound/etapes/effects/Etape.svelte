<!--
  SOUND › EFFECTS (S424) : la chaîne de la piste choisie, instrument ou kit, et l'effet de sa place choisie. Les deux
  écrans et la feuille des effets sont la pièce de la chaîne (../../../../pieces/chaine/), que MIX reprend.
-->
<script lang="ts" module>
  import type { Projet } from '../../../../../../modele';
  import { atelier } from '../../../../../etat/atelier.svelte';
  import { etabli } from '../../../../../etat/etabli.svelte';
  import type { Page } from '../../../../../pupitre/pages';
  import { CHAINE as T } from '../../../../../textes/etabli-effects';
  import { ETAPES_DU_SON } from '../../../../../textes/etabli-sound';
  import { placeDe, type Chaine } from '../../../../pieces/chaine/gestes';
  import { pageDeLaPlace, pageDesLampions } from '../../../../pieces/chaine/pages';
  import type { PageDeSection } from '../../../../plan/pages';
  import { avant } from '../../garde.svelte';

  /** Les noms des deux écrans sur la page ; la place choisie est gardée sous le premier. */
  const LAMPIONS = 'lampions';
  const EFFET = 'effet';
  const chaineDe = (tranche: number): Chaine => ({
    tranche,
    id: LAMPIONS,
    pose: () => avant.entendre(tranche),
  });

  export const auPlan: readonly PageDeSection[] = [
    {
      nom: ETAPES_DU_SON.effects,
      rang: 5,
      aller: () => etabli.passerA('effects'),
      brique: () => image(atelier.projet, atelier.piste),
    },
    {
      nom: T.effet,
      rang: 5.5,
      aller: () => etabli.passerA('effects'),
      brique: (p) => pageDeLaPlace(p, atelier.piste, placeDe(chaineDe(atelier.piste))),
    },
  ];
  /** L'image de son onglet : la guirlande telle qu'elle est ici. */
  export const image = (_: Projet, tranche: number): Page => pageDesLampions(tranche, placeDe(chaineDe(tranche)));
</script>

<script lang="ts">
  import Lieu from '../../../../Lieu.svelte';
  import EffetChoisi from '../../../../pieces/chaine/EffetChoisi.svelte';
  import { actesDeLEffet, feuilleDe } from '../../../../pieces/chaine/gestes';
  import Lampions from '../../../../pieces/chaine/Lampions.svelte';
  import ListeDesEffets from '../../../../pieces/chaine/ListeDesEffets.svelte';
  import type { Place } from '../../../../places';
  import type { Fil } from '../../etapes';

  const fil: Fil = $props();

  const chaine = $derived(chaineDe(atelier.piste));
  const places = $derived<readonly Place[]>([
    { ecrans: [{ id: LAMPIONS, noms: [T.chaine] }] },
    { ecrans: [{ id: EFFET, noms: [T.effet], actes: actesDeLEffet(chaine) }] },
  ]);
</script>

{#snippet liste({ largeur, hauteur }: { largeur: number; hauteur: number })}
  <ListeDesEffets {chaine} {largeur} {hauteur} />
{/snippet}

<Lieu
  page="{etabli.sorte}:effects"
  {places}
  {...fil}
  feuille={etabli.choix === feuilleDe(chaine) ? { titre: T.feuille, contenu: liste, sansBande: true } : null}
>
  {#snippet ecran(e, pose)}
    {#if e.id === LAMPIONS}
      <Lampions {chaine} {pose} />
    {:else}
      <EffetChoisi {chaine} {pose} id={EFFET} />
    {/if}
  {/snippet}
</Lieu>
