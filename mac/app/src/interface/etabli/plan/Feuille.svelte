<!--
  Le plan (le nom du morceau), planches Plan et PlanIphone : une ligne par section, chacune de ses pages en petit, avec
  les mêmes briques que la page. On en touche une, on y est. Sur l'iPhone, il prend aussi la place de la bande.
-->
<script lang="ts" module>
  import { PLAN } from '../../textes/etabli-pistes';

  export const titre = PLAN.titre;
  export const sansBande = true;
</script>

<script lang="ts">
  import { atelier } from '../../etat/atelier.svelte';
  import { etabli } from '../../etat/etabli.svelte';
  import Brique from '../Brique.svelte';
  import { mot } from '../toile';
  import { lePlan, type ModuleDeSection, type PageDuPlan } from './pages';
  import { vignettes } from './taille';

  interface Props {
    /** Ce qu'il a pour lui, en points de la page. */
    largeur: number;
    hauteur: number;
  }
  const { largeur, hauteur }: Props = $props();

  const fichiers = import.meta.glob<ModuleDeSection>(
    ['../sections/*/Section.svelte', '../sections/sound/etapes/*/Etape.svelte'],
    { eager: true },
  );

  let fenetreL = $state(window.innerWidth);
  let fenetreH = $state(window.innerHeight);
  const bas = $derived(fenetreH < 520 && fenetreL > fenetreH);
  const z = $derived(Math.min(1.4, Math.max(1, Math.min(fenetreL / 1440, fenetreH / 860))));

  const projet = $derived(atelier.essai ?? atelier.projet);
  const sections = $derived(lePlan(fichiers, etabli.sorte, (s) => etabli.aller(s)));
  const v = $derived(
    vignettes(
      sections.map((s) => s.pages.length),
      { W: largeur - 8, H: hauteur - 14, bas, z },
    ),
  );

  function ouvrir(p: PageDuPlan): void {
    etabli.fermer();
    etabli.aller(p.section);
    p.aller();
  }
</script>

<svelte:window bind:innerWidth={fenetreL} bind:innerHeight={fenetreH} />

<nav class="plan" aria-label={PLAN.dit} data-feuille="plan" style:gap="{v.gs}px" style:height="{hauteur}px">
  {#each sections as s (s.section)}
    <div class="ligne">
      <span style:width="{v.col}px">
        <canvas aria-hidden="true" {@attach (c) => mot(c, s.section, { r: 2, k: 1.9 * z })}></canvas>
      </span>
      <div class="pages" style:gap="{v.gy}px {v.gx}px">
        {#each s.pages as p (p.nom)}
          <button
            type="button"
            aria-label={PLAN.page(s.section.toUpperCase(), p.nom)}
            data-page="{s.section}.{p.nom}"
            style:width="{v.w}px"
            style:height="{v.hauteur}px"
            onclick={() => ouvrir(p)}
          >
            <Brique
              id="plan.{s.section}.{p.nom}"
              page={p.brique?.(projet) ?? null}
              largeur={v.w}
              ou="petite"
              dire={p.nom}
            />
            <canvas aria-hidden="true" {@attach (c) => mot(c, p.nom, { k: v.k, gris: 9 })}></canvas>
          </button>
        {/each}
      </div>
    </div>
  {/each}
</nav>

<style>
  .plan {
    display: flex;
    flex-direction: column;
    padding: 2px 4px;
    box-sizing: border-box;
    overflow: hidden;
  }
  .ligne {
    display: flex;
    align-items: flex-start;
  }
  .ligne > span {
    flex: none;
    padding-top: 4px;
  }
  .pages {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    min-width: 0;
  }
  button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  button:hover {
    filter: brightness(1.8);
  }
</style>
