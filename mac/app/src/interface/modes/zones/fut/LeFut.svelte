<script lang="ts">
  // L'onglet du fût choisi : ‹ son son ›, la carte, « Vary » et « Keep », ses huit molettes ; puis la frappe qu'on tient, ou
  // ce qui est au fût.
  import { reglage } from '../../../../gen/registre';
  import { joueUnSample } from '../../../../modele';
  import { Bouton, Menu, nouveauGeste } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { futs } from '../../../etat/futs.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { FUTS_PANNEAU as T } from '../../../textes/futs-panneau';
  import { FUTS_SAMPLE as S } from '../../../textes/futs-sample';
  import { samples } from '../futs/samples.svelte';
  import type { Disposition } from './disposition';
  import LaCarte from './LaCarte.svelte';
  import LaFrappe from './LaFrappe.svelte';
  import LeBas from './LeBas.svelte';
  import LesHuit from './LesHuit.svelte';
  import LeSample from './LeSample.svelte';
  import Nom from './Nom.svelte';
  import { panneau } from './panneau.svelte';

  let { d, largeur }: { d: Disposition; largeur: number } = $props();

  const son = $derived(panneau.son);
  const dessous = $derived(
    son.sorte === 'kit'
      ? T.duKit(son.de)
      : { modele: T.duModele, mele: T.mele, mien: T.mien, sample: S.dessous }[son.sorte],
  );
  /** Son sample, s'il en joue un : son onde prend la place de la carte. */
  const sample = $derived(joueUnSample(panneau.fut.reglages) ? panneau.fut.echantillon : undefined);

  // Le menu du son : « Load a sample… », et ce qui se fait d'un sample.
  let ancre = $state.raw<HTMLElement | null>(null);
  const gestes = $derived([
    { texte: S.charger, faire: () => void samples.charger(futs.choisi) },
    ...(sample === undefined
      ? []
      : [
          {
            texte: S.entier,
            faire: () => {
              const geste = nouveauGeste();
              for (const id of ['fut_echantillon.debut', 'fut_echantillon.fin'] as const)
                atelier.regler({ tranche: atelier.piste, rang: futs.choisi, id }, reglage(id).defaut, geste);
            },
          },
        ]),
  ]);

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
  ouvrir={{
    etiquette: S.menu(son.nom),
    ouvert: ancre !== null,
    faire: (la) => (ancre = la),
    aide: 'futs-son',
    liste: true,
  }}
/>
{#if ancre !== null}
  <Menu
    etiquette={S.menu(son.nom)}
    options={gestes.map((g) => g.texte)}
    choisi={-1}
    {ancre}
    choisir={(i) => gestes[i]?.faire()}
    fermer={() => (ancre = null)}
  />
{/if}
{#if sample === undefined}<LaCarte dit={T.ici(son.nom, dessous)} />{:else}<LeSample {sample} />{/if}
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
