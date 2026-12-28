<!--
  Le moteur est parti et l'app a renoncé à le relancer (S452) : la pieuvre hausse les épaules, et RESTART. Elle s'ouvre
  seule (../vie.svelte.ts), ou en touchant ▶, et se referme quand il revient. Le morceau, lui, est toujours là.
-->
<script lang="ts" module>
  import { ETABLI_VIE as T } from '../../textes/etabli-vie';

  export const titre = T.moteur.titre;
</script>

<script lang="ts">
  import { atelier } from '../../etat/atelier.svelte';
  import { magasin } from '../../etat/magasin.svelte';
  import type { Page } from '../../pupitre/pages';
  import Brique from '../Brique.svelte';
  import Mot from '../Mot.svelte';

  interface Props {
    /** Ce qu'elle a pour elle, en points de la page. */
    largeur: number;
    hauteur: number;
  }
  const { largeur, hauteur }: Props = $props();

  const ecran = $derived(Math.min(2 * hauteur, largeur * 0.62));
  const page = $derived<Page>({
    ecran: 'annonce-oups',
    molette: -1,
    tranche: atelier.piste,
    cle: 'panne',
    etat: () => ({ v: [0, 0, 0, 0], quoi: T.moteur.absent }),
    // Le geste à son plus haut : à l'arrêt, le dessin ne bouge pas.
    pas: () => 3,
  });
</script>

<div class="panne" data-feuille="panne" style:height="{hauteur}px">
  <Brique id="panne" {page} largeur={ecran} ou="petite" dire={T.moteur.absent} />
  <button type="button" aria-label={T.moteur.relancer} onclick={() => magasin.relancer()}>
    <Mot texte={T.moteur.relancer} k={2.4} cadre />
  </button>
</div>

<style>
  .panne {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 28px;
  }
  button {
    display: grid;
    place-items: center;
    min-width: 88px;
    min-height: 44px;
  }
</style>
