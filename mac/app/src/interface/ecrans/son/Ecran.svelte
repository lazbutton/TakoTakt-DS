<script lang="ts">
  // L'écran Son d'une piste (maquette Main) : le fil du son, puis les trois oscillateurs, le mélange, les filtres,
  // les enveloppes et les LFO. Chaque cellule est un réglage du registre : elle l'écrit dans le projet, qui
  // l'envoie au moteur. Dans une fenêtre basse, les écrans des modules et le fil se tassent.
  import { atelier } from '../../etat/atelier.svelte';
  import { regarder } from '../../etat/regarder.svelte';
  import { SON as T } from '../../textes/son';
  import Enveloppes from './Enveloppes.svelte';
  import Fil, { type Etage } from './Fil.svelte';
  import Filtres from './Filtres.svelte';
  import Lfos from './Lfos.svelte';
  import Melange from './Melange.svelte';
  import Oscillateur from './Oscillateur.svelte';

  regarder(() => ({ sondes: atelier.piste }));

  type NomModule = 'osc1' | 'osc2' | 'osc3' | 'melange' | 'filtres' | 'enveloppes' | 'lfo';

  /** Ce que prennent la charnière, la façade et ses deux rangées de cellules, et les écarts de la page. */
  const FACADE = 132;
  const ECARTS = 20;
  const ECRAN = { min: 60, max: 118 };

  let racine = $state<HTMLElement>();
  let haut = $state(642);
  const basse = $derived(haut < 600);
  const fil = $derived(basse ? 72 : 100);
  const hauteur = $derived(
    Math.round(Math.min(Math.max((haut - fil - ECARTS) / 2 - (basse ? FACADE - 14 : FACADE), ECRAN.min), ECRAN.max)),
  );

  /** Le module qui a le focus : son écran s'allume, et son étage dans le fil. */
  let tenu = $state<NomModule | null>(null);
  const ETAGE_DU_MODULE: Record<NomModule, Etage | null> = {
    osc1: 'oscillateurs',
    osc2: 'oscillateurs',
    osc3: 'oscillateurs',
    melange: 'melange',
    filtres: 'filtres',
    enveloppes: 'ampli',
    lfo: null,
  };

  function prendre(e: FocusEvent): void {
    const m = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-module]') : null;
    tenu = (m?.dataset.module as NomModule | undefined) ?? null;
  }
  function lacher(e: FocusEvent): void {
    if (e.relatedTarget instanceof Node && racine?.contains(e.relatedTarget)) return;
    tenu = null;
  }

  /** Ce que vise chaque étage du fil : sa première cellule à régler. */
  const VISEE: Partial<Record<Etage, string>> = {
    oscillateurs: '[data-module="osc1"] [data-reglage] [tabindex]',
    melange: '[data-module="melange"] [data-reglage] [tabindex]',
    filtres: '[data-module="filtres"] [data-reglage="filtre1.coupure"] [tabindex]',
    ampli: '[data-module="enveloppes"] [data-reglage] [tabindex]',
  };

  function aller(etage: Etage): void {
    if (etage === 'effets') atelier.onglet = 'effets';
    else if (etage === 'sortie') atelier.aller('mixage');
    else {
      const visee = VISEE[etage];
      if (visee !== undefined) racine?.querySelector<HTMLElement>(visee)?.focus();
    }
  }
</script>

<div
  class={['ecran-son', { basse }]}
  role="region"
  aria-label={T.ecran}
  bind:this={racine}
  bind:clientHeight={haut}
  onfocusin={prendre}
  onfocusout={lacher}
>
  <Fil hauteur={fil} tenu={tenu === null ? null : ETAGE_DU_MODULE[tenu]} {aller} />
  <div class="grille">
    {#each [1, 2, 3] as const as n (n)}
      <div class="case" data-module="osc{n}"><Oscillateur {n} {hauteur} tenu={tenu === `osc${n}`} /></div>
    {/each}
    <div class="case" data-module="melange"><Melange {hauteur} tenu={tenu === 'melange'} /></div>
    <div class="case double" data-module="filtres"><Filtres {hauteur} tenu={tenu === 'filtres'} /></div>
    <div class="case" data-module="enveloppes"><Enveloppes {hauteur} tenu={tenu === 'enveloppes'} /></div>
    <div class="case" data-module="lfo"><Lfos {hauteur} tenu={tenu === 'lfo'} /></div>
  </div>
</div>

<style>
  .ecran-son {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .grille {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 10px;
    padding-top: 10px;
  }
  .case {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    container: module / inline-size;
  }
  .double {
    grid-column: span 2;
  }
  .basse :global(.plaque) {
    padding-block: 4px 5px;
  }
  /* Des modules étroits (la plus petite fenêtre) : les cellules se serrent au lieu de se chevaucher. */
  @container module (max-width: 270px) {
    .case:not(.double) :global(.plaque) {
      padding-inline: 4px;
    }
    .case:not(.double) :global(.valeur) {
      font-size: 13px;
    }
    .case:not(.double) :global(.legende) {
      font-size: 10px;
    }
    .case:not(.double) :global(.unite) {
      margin-left: 1px;
    }
  }
  /* La ligne du titre aussi : les onglets des enveloppes ne mordent pas sur « Enveloppes ». */
  @container module (max-width: 270px) {
    .case[data-module='enveloppes'] :global([role='radiogroup'].ecran button) {
      padding-inline: 4px;
      font-size: 11px;
    }
  }
  @container module (max-width: 540px) {
    .double :global(.plaque) {
      padding-inline: 4px;
    }
    .double :global(.valeur) {
      font-size: 13px;
    }
  }
</style>
