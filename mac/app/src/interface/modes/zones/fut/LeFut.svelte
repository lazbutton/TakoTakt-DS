<script lang="ts">
  // L'onglet du fût choisi : ‹ son son ›, la carte, « Vary » et « Keep », ses huit molettes ; puis la frappe qu'on tient, ou
  // ce qui est au fût.
  import { joueUnSample } from '../../../../modele';
  import { Bouton, BoutonNu } from '../../../composants/grille';
  import { lieux } from '../../../etat/lieux.svelte';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { FUTS_SAMPLE } from '../../../textes/futs-sample';
  import type { Disposition } from './disposition';
  import LaCarte from './LaCarte.svelte';
  import LaFrappe from './LaFrappe.svelte';
  import LeBas from './LeBas.svelte';
  import LesHuit from './LesHuit.svelte';
  import LeSample from './LeSample.svelte';
  import Nom from './Nom.svelte';
  import { panneau } from './panneau.svelte';
  import { samples } from './samples.svelte';

  let { d, largeur }: { d: Disposition; largeur: number } = $props();

  const son = $derived(panneau.son);
  const dessous = $derived(
    son.sorte === 'kit'
      ? T.duKit(son.de)
      : { modele: T.duModele, mele: T.mele, mien: T.mien, sample: FUTS_SAMPLE.votreSample }[son.sorte],
  );
  /** Son sample, s'il en joue un : son onde prend la place de la carte. */
  const sample = $derived(joueUnSample(panneau.fut.reglages) ? panneau.fut.echantillon : undefined);

  const repere = $derived(lieux.manettes.minilab && lieux.manettes.reperes && lieux.manettes.molettesAuFut === true);

  // L'énergie vraie du son : elle nivelle ce qu'on mêle et ce qu'on varie.
  $effect(() => panneau.preparer());
  $effect(() => panneau.niveler());
</script>

<Nom
  {repere}
  nom={son.nom}
  {dessous}
  precedent={T.precedent}
  suivant={T.suivant}
  voisin={(sens) => panneau.voisin(sens)}
/>
{#if sample}
  <LeSample echantillon={sample} />
{:else}
  <LaCarte dit={T.ici(son.nom, dessous)} />
{/if}
<div class="gestes">
  <span>
    <Bouton hauteur={28} corps={12} colore title={T.varyDit} data-aide="futs-varier" onclick={() => panneau.varier()}>
      {T.vary}
    </Bouton>
  </span>
  <span>
    <Bouton hauteur={28} corps={12} title={T.keepDit} data-aide="futs-garder" onclick={() => panneau.garder()}>
      {T.keep}
    </Bouton>
  </span>
  <span class="charger" title={FUTS_SAMPLE.charger} data-aide="futs-sample-charger">
    <BoutonNu icone="dossier" etiquette={FUTS_SAMPLE.charger} ton="second" onclick={() => void samples.choisir()} />
  </span>
</div>
<LesHuit {d} {largeur} />
<span class="filet"></span>
<div class="bas">
  {#if panneau.tenue !== null}
    <LaFrappe {d} {largeur} pas={panneau.tenue} />
  {:else}
    <LeBas {d} {largeur} />
  {/if}
</div>

<style>
  .gestes {
    display: flex;
    flex: none;
    gap: 6px;
  }
  .gestes span {
    display: flex;
    flex: 1 1 0;
  }
  .gestes :global(button) {
    flex: 1;
  }
  .gestes .charger {
    flex: none;
    width: 28px;
    border-radius: 8px;
    background: var(--releve);
  }
  .filet {
    flex: none;
    height: 1px;
    background: var(--filet);
  }
  .bas {
    display: flex;
    flex: none;
    flex-direction: column;
  }
</style>
