<script lang="ts">
  // La forme d'un LFO, deux cycles de part et d'autre de zéro (ecran_lfo() des maquettes), et où il en est quand le
  // moteur le dit. Un LFO dessiné a l'écran de Modulation à la place : il se retouche là.
  import type { IdLfo } from '../../../modele';
  import { chemin } from '../../composants';
  import { MODULATION as T } from '../../textes/modulation';
  import { formeLfo } from '../modulation/lois';
  import type { TeteDuLfo } from '../modulation/sources';

  interface Props {
    lfo: IdLfo;
    nom: string;
    forme: number;
    tete: TeteDuLfo | null;
  }
  let { lfo, nom, forme, tete }: Props = $props();

  const CYCLES = 2;
  /** Pair : les sauts d'un carré ou d'une scie tombent entre deux points, un trait presque droit. */
  const POINTS = 400;
  const G = 12;

  let l = $state(0);
  let h = $state(0);
  // Sous 110 points de haut (une fenêtre basse), la courbe garde ce que lui laisse le titre.
  const [haut, bas] = $derived(h < 110 ? [30, h - 8] : [39, h - 19]);
  const milieu = $derived((haut + bas) / 2);
  const x = (cycles: number): number => G + ((l - 2 * G) * cycles) / CYCLES;
  const y = (v: number): number => milieu - ((bas - haut) / 2) * v;

  const courbe = $derived(
    Array.from({ length: POINTS + 1 }, (_, i): [number, number] => {
      const cycles = (CYCLES * i) / POINTS;
      return [x(cycles), y(formeLfo(forme, i === POINTS ? 0.99999 : cycles % 1, []))];
    }),
  );

  // Le moteur dit la place dans le cycle, pas lequel des deux : la tête passe à l'autre quand elle repart du début.
  let second = $state(false);
  let avant = 0;
  $effect.pre(() => {
    const place = tete?.place ?? 0;
    if (tete === null) second = false;
    else if (place < avant - 0.5) second = !second;
    avant = place;
  });
  const ici = $derived(
    tete === null
      ? null
      : { x: x(tete.place + (second ? 1 : 0)), y: y(tete.valeur ?? formeLfo(forme, tete.place, [])) },
  );
</script>

<div class="cycles" data-dessin={lfo} bind:clientWidth={l} bind:clientHeight={h}>
  {#if l > 0 && h > 0}
    <svg width={l} height={h} role="img" aria-label={T.lfo.ecran(nom)}>
      <path class="zero" d="M{G} {milieu}H{l - G}" />
      <path class="aire" d={chemin([[G, milieu], ...courbe, [l - G, milieu]], true)} />
      <path class="courbe" d={chemin(courbe)} />
      {#if ici !== null}
        <path class="tete" data-tete={tete?.place.toFixed(4)} d="M{ici.x} {haut - 5}V{Math.min(bas + 7, h - 2)}" />
        <circle cx={ici.x} cy={ici.y} r="4.5" />
      {/if}
    </svg>
  {/if}
</div>

<style>
  .cycles {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
  }
  path {
    fill: none;
  }
  .zero {
    stroke: var(--bord);
  }
  .aire {
    fill: var(--citron);
    fill-opacity: 0.1;
  }
  .courbe {
    stroke: var(--citron);
    stroke-width: 2.2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .tete {
    stroke: color-mix(in srgb, var(--citron) 40%, var(--ecran));
  }
  circle {
    fill: var(--blanc);
  }
</style>
