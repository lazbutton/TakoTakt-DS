<script lang="ts" module>
  /** La page qu'on avait sous les yeux : on la retrouve en rouvrant la feuille. */
  let derniere = 0;
</script>

<script lang="ts">
  // Contrôleurs : une feuille qui prend la place sous la barre, cinq pages (grille/Duo, Apc, Minilab, Bcr, Manettes).
  // Une page est dessinée à la taille de la maquette (1352 × 718) ; plus petite, la fenêtre la réduit d'un bloc. La
  // fenêtre à deux modes a les siennes (compo/) : elle ouvre la même feuille, sur les mêmes noms de page.
  import { untrack } from 'svelte';

  import { Bouton, Segments } from '../../composants/grille';
  import { lieux } from '../../etat/lieux.svelte';
  import { modes } from '../../etat/modes.svelte';
  import { MANETTES_PAGES } from '../../textes/manettes-pages';
  import Apc from './Apc.svelte';
  import Bcr from './Bcr.svelte';
  import FeuilleDeCompo from './compo/FeuilleDeCompo.svelte';
  import Duo from './Duo.svelte';
  import MiniLab from './MiniLab.svelte';
  import Reglages from './Reglages.svelte';

  const T = MANETTES_PAGES;
  const PAGES = [Duo, Apc, MiniLab, Bcr, Reglages];
  const NOMS = ['duo', 'apc', 'minilab', 'bcr', 'reglages'];
  const [LARGE, HAUT] = [1352, 718];

  // « pour » : { page: 'apc' } ouvre la feuille sur cette page.
  const pour = untrack(() => lieux.feuille?.pour);
  const demandee = typeof pour === 'object' && pour !== null && 'page' in pour ? NOMS.indexOf(String(pour.page)) : -1;
  if (demandee >= 0) derniere = demandee;
  let page = $state(derniere);
  const Page = $derived(PAGES[page] ?? Duo);

  let large = $state(LARGE);
  let haut = $state(HAUT);
  const echelle = $derived(Math.min(1, large / LARGE, haut / HAUT));

  /** Sommes-nous dans la fenêtre à deux modes ? La fenêtre qui porte la feuille le dit mieux que le réglage : la galerie
   * pose celle à deux modes sans le changer. */
  let aDeuxModes = $state(modes.fenetre === 'modes');
  const situer = (feuille: Element): void => {
    aDeuxModes = feuille.closest('.fenetre.modes') !== null;
  };
</script>

{#if aDeuxModes}
  <FeuilleDeCompo />
{:else}
  <div class="controleurs" role="dialog" aria-modal="true" aria-label={T.titre} {@attach situer}>
    <header>
      <h1>{T.titre}</h1>
      <Segments
        neutre
        etiquette={T.ongletsDit}
        noms={T.onglets}
        choisi={page}
        choisir={(rang) => {
          page = rang;
          derniere = rang;
        }}
        hauteur={34}
        corps={13}
      />
      <div class="souple"></div>
      <Bouton hauteur={34} onclick={() => lieux.fermer()}>{T.terminer}</Bouton>
    </header>

    <div class="carte">
      <div class="place" bind:clientWidth={large} bind:clientHeight={haut}>
        <div class="scene" data-page={NOMS[page]} style:width="{LARGE}px" style:height="{HAUT}px" style:zoom={echelle}>
          <Page />
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .controleurs {
    position: absolute;
    inset: 0;
    display: flex;
    box-sizing: border-box;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px 16px;
    background: var(--ecran);
  }
  header {
    display: flex;
    flex: none;
    height: 40px;
    align-items: center;
    gap: 18px;
  }
  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 740;
    letter-spacing: -0.01em;
    color: var(--blanc);
  }
  .souple {
    flex: 1;
  }
  .carte {
    display: flex;
    flex: 1 1 0;
    min-height: 0;
    box-sizing: border-box;
    padding: 24px 28px;
    border-radius: 14px;
    background: var(--facade);
  }
  .place {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .scene {
    margin: 0 auto;
  }
  @media (max-height: 820px) {
    .controleurs {
      gap: 8px;
      padding: 10px 12px 12px;
    }
    .carte {
      padding: 16px 18px;
    }
  }
</style>
