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
  import { etabli, type Section } from '../../etat/etabli.svelte';
  import Brique from '../Brique.svelte';
  import BriqueLibre from '../BriqueLibre.svelte';
  import { mesure } from '../mesure.svelte';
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

  const t = $derived(mesure.pour());
  const court = $derived(t.facon === 'court');

  // Le plan prend tout ce qu'il y a jusqu'à la bande (sur un téléphone, jusqu'en bas) ; le socle ne donne à une feuille
  // qu'une rangée d'écrans (« hauteur ») : il mesure donc sa place lui-même.
  let plan = $state<HTMLElement>();
  let libre = $state(0);
  $effect(() => {
    const lieu = plan?.closest<HTMLElement>('.lieu');
    if (lieu === null || lieu === undefined) return;
    const lire = (): void => {
      const c = getComputedStyle(lieu);
      const bande = lieu.querySelector<HTMLElement>('.bande')?.offsetHeight ?? 0;
      const marges = (parseFloat(c.paddingTop) || 0) + (parseFloat(c.paddingBottom) || 0);
      libre = lieu.clientHeight - marges - t.legende - t.entre - (bande > 0 ? bande + t.entre : 0);
    };
    lire();
    const yeux = new ResizeObserver(lire);
    yeux.observe(lieu);
    return () => yeux.disconnect();
  });
  const place = $derived(Math.max(libre, hauteur));

  const projet = $derived(atelier.essai ?? atelier.projet);
  const sections = $derived(lePlan(fichiers, etabli.sorte));
  const v = $derived(
    vignettes(
      sections.map((s) => Math.max(s.pages.length, 1)),
      { W: largeur - 8, H: place - 4, bas: court, z: t.z },
    ),
  );

  function aLaSection(s: Section): void {
    etabli.fermer();
    etabli.aller(s);
  }
  function ouvrir(p: PageDuPlan): void {
    aLaSection(p.section);
    p.aller();
  }
</script>

<nav
  bind:this={plan}
  class="plan"
  aria-label={PLAN.dit}
  data-feuille="plan"
  style:gap="{v.gs}px"
  style:height="{place}px"
>
  {#each sections as s (s.section)}
    <div class="ligne">
      <button
        type="button"
        class="section"
        aria-label={PLAN.section(s.section.toUpperCase())}
        data-mene={s.section}
        style:width="{v.col}px"
        onclick={() => aLaSection(s.section)}
      >
        <canvas aria-hidden="true" {@attach (c) => mot(c, s.section, { r: 2, k: 1.9 * t.z })}></canvas>
      </button>
      <div class="pages" style:gap="{v.gy}px {v.gx}px">
        {#each s.pages as p (p.nom)}
          <button
            type="button"
            aria-label={PLAN.page(s.section.toUpperCase(), p.nom)}
            data-mene="{s.section}.{p.nom}"
            style:width="{v.w}px"
            style:height="{v.hauteur}px"
            onclick={() => ouvrir(p)}
          >
            {#if p.libre !== undefined}
              <BriqueLibre
                largeur={v.w}
                hauteur={v.w / 2}
                echelle={v.w / (p.unites ?? 172)}
                dessiner={p.libre(projet)}
                etiquette={p.nom}
              />
            {:else}
              <Brique
                id="plan.{s.section}.{p.nom}"
                page={p.brique?.(projet) ?? null}
                largeur={v.w}
                ou="petite"
                dire={p.nom}
                {...p.dessin === undefined ? {} : { dessin: p.dessin }}
              />
            {/if}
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
  .section {
    flex: none;
    min-height: 44px;
    padding-top: 4px;
  }
  button:hover {
    filter: brightness(1.8);
  }
  /* Les petits écrans ne se règlent pas ici : on touche la page. */
  .pages :global(canvas) {
    pointer-events: none;
  }
</style>
