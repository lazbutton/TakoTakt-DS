<script lang="ts">
  // Ce qui sort, tel que le moteur le mesure : l'intensité et sa courbe, la crête, ce que retient le limiteur, la largeur
  // (lieux/mixer/Sortie.svelte, sans l'export, qui est dans la barre). Elle n'existe que le temps où le volet est ouvert :
  // rien ne se lit ni ne se dessine sans elle.
  import { atelier } from '../../../etat/atelier.svelte';
  import { live } from '../../../etat/live.svelte';
  import { magasin } from '../../../etat/magasin.svelte';
  import { SILENCE } from '../../../etat/niveaux.svelte';
  import { chemins, hauteurDe, points, REFERENCE } from '../../../lieux/mixer/courbe';
  import { largeurDe } from '../../../lieux/mixer/largeur';
  import { trace } from '../../../lieux/mixer/trace.svelte';
  import { COMPO_SORTIES } from '../../../textes/compo-sorties';
  import { MIXER } from '../../../textes/mixer';
  import { Recente } from './recente.svelte';

  /** La courbe se range le long du morceau ; sinon elle dit la dernière minute. */
  let { morceau }: { morceau: boolean } = $props();

  const T = MIXER.sortie;
  const DIXIEME = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const ecrit = (v: number): string => DIXIEME.format(Math.round(v * 10) / 10 || 0).replace('-', '−');
  const mesuree = (v: number | undefined): string => (v === undefined || v <= SILENCE ? T.rien : ecrit(v));

  const recente = new Recente();
  $effect(() => recente.ecouter());

  let l = $state(228);
  let h = $state(110);
  const trait = $derived(chemins(points(morceau ? trace.mesures : recente.mesures, l, h), h));
  const reference = $derived(hauteurDe(REFERENCE, h));
  const place = $derived(morceau ? trace.place : null);

  // Des textes : trente relevés par seconde ne redessinent que ceux qui changent.
  const intensite = $derived(mesuree(magasin.niveaux?.intensite_morceau));
  const crete = $derived(T.crete(mesuree(magasin.niveaux?.vraie_crete)));
  /** Au dixième, comme on l'écrit : le trait ne bouge pas pour moins. */
  const retient = $derived(Math.round((magasin.baisses?.limiteur ?? 0) * 10) / 10);
  const limiteur = $derived(atelier.valeur({ tranche: 7, rang: 0, id: 'general.limiteur' }) !== 0);
  /** Le trait du limiteur est plein à 10 dB. */
  const PLEIN_A = 10;
  const largeur = $derived(largeurDe(live.commun));
</script>

<div
  class="courbe"
  bind:clientWidth={l}
  bind:clientHeight={h}
  role="img"
  aria-label={morceau ? T.courbe : COMPO_SORTIES.courbeRecente}
>
  <svg width={l} height={h} aria-hidden="true">
    <path class="aire" d={trait.aire} />
    <path class="trait" d={trait.trait} />
    <line class="reference" x1="0" y1={reference} x2={l} y2={reference} />
    <text x={l - 4} y={reference - 5}>{T.reference}</text>
    {#if place !== null}<line class="tete-de-lecture" x1={l * place} y1="0" x2={l * place} y2={h} />{/if}
  </svg>
</div>
<div class="mesures" title={T.intensiteDit}>
  <span class="intensite" data-intensite>{intensite}</span>
  <span class="unite">{T.lufs}</span>
  <span class="mot" data-crete>{crete}</span>
</div>
<div class={['rang', { sans: !limiteur }]}>
  <span class="nom">{T.limiteur}</span>
  <span
    class="rail"
    role="meter"
    aria-label={T.retient}
    aria-valuemin={0}
    aria-valuemax={PLEIN_A}
    aria-valuenow={retient}
  >
    <span class="plein limite" style:transform="scaleX({Math.min(retient / PLEIN_A, 1)})"></span>
  </span>
  <span class="retient" data-retient>{retient > 0 ? ecrit(-retient) : T.rien}</span>
</div>
<div class="rang" data-largeur title={T.largeurDit}>
  <span class="nom">{T.largeur}</span>
  <span
    class="rail"
    role="meter"
    aria-label={T.largeur}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(largeur.part * 100)}
    aria-valuetext={T.phases[largeur.phase]}
  >
    <span class={['plein ouverte', largeur.phase]} style:transform="scaleX({largeur.part})"></span>
  </span>
  <span class="mot">{T.phases[largeur.phase]}</span>
</div>

<style>
  .courbe {
    flex: 0 1 110px;
    min-height: 56px;
    overflow: hidden;
    border-radius: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  svg {
    display: block;
  }
  .aire {
    fill: var(--rose);
    opacity: 0.18;
  }
  .trait {
    fill: none;
    stroke: var(--rose);
    stroke-width: 1.8;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .reference {
    stroke: var(--vert);
    stroke-width: 1;
    stroke-dasharray: 3 4;
  }
  text {
    fill: var(--vert);
    font-size: 9.5px;
    font-weight: 600;
    text-anchor: end;
  }
  .tete-de-lecture {
    stroke: var(--blanc);
    stroke-width: 1.2;
    opacity: 0.7;
  }
  .mesures {
    flex: none;
    display: flex;
    align-items: baseline;
    gap: 6px;
    white-space: nowrap;
    line-height: 26px;
  }
  .intensite {
    font-size: 22px;
    font-weight: 720;
    color: var(--blanc);
  }
  .unite {
    flex: 1;
    font-size: 11px;
    font-weight: 600;
    color: var(--legende);
  }
  .mot {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .rang {
    flex: none;
    height: 16px;
    display: flex;
    align-items: center;
    gap: 9px;
    white-space: nowrap;
  }
  .nom {
    width: 48px;
    flex: none;
    font-size: 11px;
    font-weight: 560;
    color: var(--legende);
  }
  .rail {
    flex: 1;
    height: 5px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--creux);
  }
  .plein {
    display: block;
    height: 5px;
    border-radius: 3px;
  }
  .limite {
    background: var(--citron);
    transform-origin: right;
  }
  .ouverte {
    background: var(--vert);
  }
  .ouverte.horsPhase {
    background: var(--citron);
  }
  .retient {
    min-width: 28px;
    text-align: right;
    font-size: 11.5px;
    font-weight: 650;
    color: var(--citron);
  }
  .sans .nom,
  .sans .retient {
    color: var(--discret);
  }
</style>
