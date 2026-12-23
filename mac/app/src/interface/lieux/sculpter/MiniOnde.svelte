<script lang="ts">
  // Le petit dessin d'un étage (mini_scope() des maquettes) : une onde de −1 à 1, sur 28 de haut. Trop étroit, il se
  // tasse sans épaissir son trait.
  import { trace } from './etages';

  interface Props {
    points: ArrayLike<number>;
    largeur?: number;
    trait?: number;
    marge?: number;
    /** Ce qui ramène les étages à une même échelle. */
    echelle?: number;
    /** Ce que le moteur mesure, et non ce que disent les réglages : un essai le lit. */
    mesure?: boolean;
    /** Où elle en est, de 0 à 1. */
    tete?: number | undefined;
  }
  let { points, largeur = 150, trait = 1.6, marge = 3, echelle = 1, mesure = false, tete }: Props = $props();

  const H = 28;
  const y = $derived.by(() => {
    if (tete === undefined) return 0;
    const v = points[Math.round(tete * (points.length - 1))] ?? 0;
    return H / 2 - (H / 2 - marge) * v * echelle;
  });
</script>

<svg
  viewBox="0 0 {largeur} {H}"
  style:width="{largeur}px"
  height={H}
  preserveAspectRatio="none"
  aria-hidden="true"
  data-mesure={mesure}
>
  <path d={trace(points, largeur, H, 2, marge, echelle)} stroke-width={trait} />
  {#if tete !== undefined}<circle cx={2 + (largeur - 4) * tete} cy={y} r="3" />{/if}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    max-width: 100%;
  }
  @media (min-width: 1500px) {
    svg {
      width: 100% !important;
    }
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-linejoin: round;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  circle {
    fill: var(--blanc);
  }
</style>
