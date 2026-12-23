<script lang="ts">
  // La glisse, pendant qu'on tient sa durée ou sa loi : une note qui monte d'une octave, et quand elle arrive. L'axe
  // fait quatre fois la durée, quelle que soit la loi : on les compare en passant de l'une à l'autre.
  import { ecrireEnLigne, reglage } from '../../../gen/registre';
  import { chemin } from '../../composants';
  import { SON as T } from '../../textes/son';
  import { arriveeDeGlisse, resteDeGlisse } from './glisse';

  interface Props {
    duree: number;
    loi: number;
    hauteur: number;
  }
  let { duree, loi, hauteur }: Props = $props();

  const OCTAVE = 12;
  const AXE = 4;
  const POINTS = 161;
  const [COTE, HAUT, BAS] = [14, 38, 22];

  let l = $state(0);
  const x = (t: number): number => COTE + ((l - 2 * COTE) * t) / (AXE * duree);
  const y = (reste: number): number => HAUT + ((hauteur - BAS - HAUT) * reste) / OCTAVE;
  const points = $derived(
    Array.from({ length: POINTS }, (_, i): [number, number] => {
      const t = (AXE * duree * i) / (POINTS - 1);
      return [x(t), y(resteDeGlisse(loi, duree, OCTAVE, t))];
    }),
  );
  const arrivee = $derived(arriveeDeGlisse(loi, duree, OCTAVE));
</script>

<div role="img" aria-label={T.melange.glisse} bind:clientWidth={l}>
  {#if l > 0}
    <svg width={l} height={hauteur} aria-hidden="true">
      <path class="but" d="M{COTE} {HAUT + 0.5}H{l - COTE}" />
      <path class="arrivee" d="M{x(arrivee)} {HAUT}V{hauteur - BAS}" />
      <path class="trait" d={chemin(points)} />
      <circle cx={x(arrivee)} cy={HAUT} r="3.6" />
      <text x={x(arrivee)} y={hauteur - 7} text-anchor={arrivee > 2 * duree ? 'end' : 'middle'}>
        {ecrireEnLigne(reglage('melange.glisse'), arrivee)}
      </text>
    </svg>
  {/if}
</div>

<style>
  div {
    position: absolute;
    inset: 0;
  }
  svg {
    display: block;
    fill: none;
  }
  .but {
    stroke: var(--bord);
  }
  .arrivee {
    stroke: var(--creux);
    stroke-dasharray: 3 4;
  }
  .trait {
    stroke: var(--piste);
    stroke-width: 2.2;
    stroke-linejoin: round;
  }
  circle {
    fill: var(--blanc);
  }
  text {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 500;
  }
</style>
