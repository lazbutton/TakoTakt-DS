<script lang="ts">
  // Le fil du son (ou du kit), la page ouverte, puis ce qui bouge et le clavier (sculpter/). La « Sortie » du fil mène
  // au mixage, et Échap ne replie pas le tiroir quand il sert à autre chose. Hors « Expert » (S213) : la page
  // seule (le clavier est dans la tête) ; un kit garde son fil, qui choisit ses fûts.
  import { Carte } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { regarder } from '../../../etat/regarder.svelte';
  import CeQuiBouge from './sculpter/CeQuiBouge.svelte';
  import Essayer from './sculpter/Essayer.svelte';
  import { sculpter } from './sculpter/etat.svelte';
  import Fil from './sculpter/Fil.svelte';
  import FilDuKit from './sculpter/FilDuKit.svelte';
  import { nomDeSource } from './sculpter/noms';
  import { pageNommee } from './sculpter/pages';
  import { SCULPTER } from '../../../textes/sculpter';
  import { macros, toucheSous } from '../../zones/son/macros.svelte';
  import { FENETRE_BASSE, hauteurDe } from './hauteurs';

  // Les ondes et les modulations de la piste : pour le fil et les jauges (qui les montrent aussi hors « Expert »). Une
  // page n'a pas à les redemander.
  regarder(() => ({ sondes: atelier.piste }));

  const Page = $derived(pageNommee(sculpter.page));
  const main = $derived(sculpter.enMain);
  /** Sans le fil du son, c'est ici qu'on apprend que la DS joue la piste. */
  const ditLaDs = $derived(
    !modes.expert && atelier.valeur({ tranche: atelier.piste, rang: 0, id: 'piste.cote' }) < 0.5,
  );
  /** Sous cette hauteur, la page défile au lieu de se tasser jusqu'à ne plus se lire. */
  let fenetre = $state(window.innerHeight);
  const mini = $derived(hauteurDe(sculpter.page, atelier.kit, fenetre <= FENETRE_BASSE, !modes.expert));

  // Une autre piste, une autre page : ce qu'on tenait n'y a plus sa place. En partant aussi.
  $effect(() => {
    void atelier.piste;
    void sculpter.page;
    return () => sculpter.lacher();
  });

  let racine: HTMLElement | undefined = $state();
  let page: HTMLElement | undefined = $state();
  // Une autre page repart de son haut.
  $effect(() => {
    void sculpter.page;
    if (page) page.scrollTop = 0;
  });
  /** Un doigt posé dans le tiroir : on tient quelque chose (un effet qu'on glisse, une poignée). */
  let tient = false;

  /** Échap, avant que la fenêtre ne le prenne pour replier le tiroir. */
  function echap(e: KeyboardEvent): void {
    // Une macro qui attend son réglage : c'est à son volet d'y renoncer.
    if (e.key !== 'Escape' || macros.attend) return;
    if (sculpter.enMain !== null) {
      e.preventDefault();
      e.stopPropagation();
      sculpter.lacher();
      return;
    }
    // La palette des sources ouverte : c'est elle qui se ferme.
    const lier = racine?.querySelector<HTMLElement>(`[aria-label="${SCULPTER.bouge.titre}"] button.enfonce`);
    if (lier) {
      e.preventDefault();
      lier.click();
      return;
    }
    // Un geste en cours : Échap l'annule (la chaîne des effets), le tiroir reste.
    if (tient) e.preventDefault();
  }

  function versSaMacro(e: MouseEvent): void {
    if (!modes.expert) return;
    const t = toucheSous(e.target);
    if (t?.quoi !== 'macro') return;
    e.preventDefault();
    macros.ouvrir(t.rang);
  }
</script>

<svelte:window
  bind:innerHeight={fenetre}
  onkeydowncapture={echap}
  onpointerdowncapture={(e) => (tient = e.target instanceof Node && racine?.contains(e.target) === true)}
  onpointerupcapture={() => (tient = false)}
  onpointercancelcapture={() => (tient = false)}
  onblur={() => (tient = false)}
  onpointerdown={(e) => {
    // Toucher ailleurs qu'un réglage ou une source, c'est renoncer.
    if (sculpter.enMain === null || !(e.target instanceof Element)) return;
    if (e.target.closest('[data-cible], [data-source]') === null) sculpter.lacher();
  }}
/>

<div class="dedans" bind:this={racine}>
  {#if modes.expert || atelier.kit}
    <div class="fil">
      {#if atelier.kit}<FilDuKit />{:else}<Fil />{/if}
    </div>
  {/if}
  {#if ditLaDs}<p class="ds">{SCULPTER.fil.coteDs}</p>{/if}
  <!-- En « Expert », un clic droit sur une macro de L'essentiel ouvre son volet, comme dans le panneau du son. -->
  <div class="page" role="presentation" bind:this={page} oncontextmenu={versSaMacro}>
    <div class="pose" style:--mini="{mini}px">
      {#if Page}<Page />{/if}
    </div>
  </div>
  {#if modes.expert}
    <Carte marge="8px 16px 10px">
      <div class="bas"><CeQuiBouge /><Essayer /></div>
    </Carte>
  {/if}
  {#if main?.ou}
    <span class="suit" style:transform="translate({main.ou.x + 10}px, {main.ou.y + 10}px)">
      {nomDeSource(main.source)}
    </span>
  {/if}
</div>

<style>
  .dedans {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .fil {
    flex: none;
    display: flex;
    flex-direction: column;
  }
  /* La page a sa hauteur au plus juste : en dessous, elle défile. */
  .page {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden auto;
    scrollbar-width: thin;
    scrollbar-color: var(--releve) transparent;
  }
  .pose {
    flex: 1 0 var(--mini);
    /* Sans cela, son contenu l'empêcherait de descendre sous la hauteur de ses rangées à l'aise. */
    min-height: 0;
    min-width: 0;
    display: flex;
    gap: 10px;
  }
  .ds {
    flex: none;
    margin: 0 14px;
    font-size: 12px;
    font-weight: 600;
    color: var(--citron);
  }
  .bas {
    display: flex;
    align-items: center;
    gap: 28px;
  }
  .suit {
    position: fixed;
    z-index: 5;
    left: 0;
    top: 0;
    padding: 6px 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 650;
    background: var(--citron);
    color: var(--nuit);
    pointer-events: none;
  }
</style>
