<script lang="ts" module>
  /** La page qu'on avait sous les yeux : on la retrouve en rouvrant la feuille. */
  let derniere = 0;
</script>

<script lang="ts">
  // Contrôleurs dans la fenêtre à deux modes : une carte à la taille des planches (1408 × 818 à 1440 × 900), ses
  // onglets en haut à droite, sans en-tête. Plus petite, la fenêtre la réduit d'un bloc ; plus grande, elle garde sa
  // taille, au milieu.
  import { untrack } from 'svelte';

  import { Bouton, Segments } from '../../../composants/grille';
  import { lieux } from '../../../etat/lieux.svelte';
  import { MANETTES_PAGES } from '../../../textes/manettes-pages';
  import Bcr from '../Bcr.svelte';
  import Apc from './Apc.svelte';
  import Duo from './Duo.svelte';
  import MiniLab from './MiniLab.svelte';
  import Reglages from './Reglages.svelte';

  const T = MANETTES_PAGES;
  const PAGES = [Duo, Apc, MiniLab, Bcr, Reglages];
  const NOMS = ['duo', 'apc', 'minilab', 'bcr', 'reglages'];
  const [LARGE, HAUT] = [1408, 818];

  // « pour » : { page: 'apc' } ouvre la feuille sur cette page.
  const pour = untrack(() => lieux.feuille?.pour);
  const demandee = typeof pour === 'object' && pour !== null && 'page' in pour ? NOMS.indexOf(String(pour.page)) : -1;
  if (demandee >= 0) derniere = demandee;
  let page = $state(derniere);
  const Page = $derived(PAGES[page] ?? Duo);

  let large = $state(LARGE);
  let haut = $state(HAUT);
  const echelle = $derived(Math.min(1, large / LARGE, haut / HAUT));
</script>

<div class="controleurs" role="dialog" aria-modal="true" aria-label={T.titre}>
  <div class="place" bind:clientWidth={large} bind:clientHeight={haut}>
    <div
      class={['carte', NOMS[page]]}
      data-page={NOMS[page]}
      style:width="{LARGE}px"
      style:height="{HAUT}px"
      style:zoom={echelle}
    >
      <nav>
        <Segments
          neutre
          etiquette={T.ongletsDit}
          noms={T.onglets}
          choisi={page}
          choisir={(rang) => {
            page = rang;
            derniere = rang;
          }}
          hauteur={28}
          corps={12}
        />
        <Bouton hauteur={28} onclick={() => lieux.fermer()}>{T.terminer}</Bouton>
      </nav>
      <Page />
    </div>
  </div>
</div>

<style>
  .controleurs {
    position: absolute;
    inset: 0;
    display: flex;
    box-sizing: border-box;
    padding: 14px 16px 16px;
    background: var(--ecran);
  }
  .place {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .carte {
    position: relative;
    flex: none;
    box-sizing: border-box;
    padding: 22px 30px 20px;
    border-radius: 14px;
    background: var(--facade);
  }
  /* La page de la BCR32 est celle d'aujourd'hui, large de 1352. */
  .carte.bcr {
    padding: 22px 28px 20px;
  }
  nav {
    position: absolute;
    z-index: 1;
    top: 8px;
    right: 14px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
</style>
