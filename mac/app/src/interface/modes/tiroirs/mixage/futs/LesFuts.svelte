<script lang="ts">
  // Le mixage d'un kit (S324) : une tranche par fût, puis le kit et le général. Le même dans le tiroir du mixage et dans la
  // bande d'une grande fenêtre ; il y prend la place des tranches des pistes. Planches batterie/DrumsMixer, DrumsGrand.
  import { NOMBRES } from '../../../../../gen/registre';
  import { futs } from '../../../../etat/futs.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { ECART } from '../../../zones/pistes/geometrie';
  import { BUS_PLUS_HAUTS, DEUX_COLONNES, lignesDuBus, mesurer, mesurerEnColonne } from '../mesures';
  import Sorties from '../Sorties.svelte';
  import Fut from './Fut.svelte';
  import Kit from './Kit.svelte';

  interface Props {
    /** Toute la rangée, dans la bande ; null : le tiroir, où les tranches se partagent la place. */
    largeur: number | null;
    /** Celle d'une tranche. */
    hauteur: number;
  }
  let { largeur, hauteur }: Props = $props();

  const KIT = $derived(modes.taille.grand ? 150 : 92);
  const GENERAL = $derived(modes.taille.grand ? 150 : 104);
  /** Le filet qui précède le général. */
  const FILET = 1;
  const une = $derived(
    largeur === null ? null : Math.floor((largeur - KIT - GENERAL - FILET - (NOMBRES.futs + 2) * ECART) / NOMBRES.futs),
  );
  const large = $derived(une !== null && une >= DEUX_COLONNES ? mesurer(une, hauteur, null) : null);
  const colonne = $derived(mesurerEnColonne(hauteur, null));

  let rangee: HTMLElement | undefined = $state();
  /** ← et → vont d'un fût à l'autre. */
  function toucher(e: KeyboardEvent, f: number): void {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    const vers = Math.min(Math.max(f + d, 0), NOMBRES.futs - 1);
    futs.choisir(vers);
    rangee?.querySelector<HTMLElement>(`[data-tranche-du-fut="${vers}"] .choisir`)?.focus();
  }
</script>

<div class="rangee" data-mixage="futs" style:gap="{ECART}px" bind:this={rangee}>
  {#each { length: NOMBRES.futs }, f (f)}
    <Fut fut={f} largeur={une} {hauteur} {large} course={colonne.course} toucher={(e) => toucher(e, f)} />
  {/each}
  <Kit largeur={KIT} {hauteur} />
  {#if largeur === null}
    <Sorties seul large={false} course={hauteur - 122} lignes={lignesDuBus(hauteur, hauteur - 122)} retour={GENERAL} />
  {:else}
    <Sorties seul large hauteur={hauteur + BUS_PLUS_HAUTS} retour={GENERAL} />
  {/if}
</div>

<style>
  .rangee {
    flex: 1;
    min-height: 0;
    display: flex;
  }
</style>
