<script lang="ts">
  // Une table d'ondes en relief (e_table() des maquettes) : dix de ses ondes l'une derrière l'autre, de la position 0
  // (devant) à 100 (au fond), et en clair l'onde qu'on entend, à sa vraie place.
  import { onde, type Osc } from '../../../../../../ecrans/son/ondes';

  interface Props {
    l: number;
    h: number;
    osc: Osc;
    etiquette: string;
  }
  let { l, h, osc, etiquette }: Props = $props();

  const IMAGES = 10;
  /** Assez de points pour les harmoniques hautes des voyelles. */
  const POINTS = 200;
  /** Le décalage d'une image à la suivante, et la hauteur d'une onde : les mesures de la planche (264 × 104). */
  const pasX = $derived(5.5 * Math.min(1, (l - 28) / 236));
  const pasY = $derived((h - 48) / (IMAGES - 1));
  const amplitude = $derived((18 * h) / 104);

  function chemin(points: ArrayLike<number>, place: number): string {
    const [x0, y0] = [14 + place * pasX, h - 15 - place * pasY];
    let d = '';
    for (let i = 0; i < points.length; i++) {
      const x = x0 + ((l - 78) * i) / (points.length - 1);
      d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${(y0 - amplitude * (points[i] ?? 0)).toFixed(1)}`;
    }
    return d;
  }

  const images = $derived(
    Array.from({ length: IMAGES }, (_, k) => onde({ ...osc, position: (100 * k) / (IMAGES - 1) }, POINTS, 1)),
  );
  const place = $derived((Math.min(Math.max(osc.position, 0), 100) / 100) * (IMAGES - 1));
  const courante = $derived(onde(osc, POINTS, 1));
  /** Du fond vers l'avant : celles de devant passent par-dessus. L'onde entendue prend la place de la plus proche. */
  const dessous = $derived(
    Array.from({ length: IMAGES }, (_, i) => IMAGES - 1 - i).filter((k) => k > Math.round(place)),
  );
  const devant = $derived(
    Array.from({ length: IMAGES }, (_, i) => IMAGES - 1 - i).filter((k) => k < Math.round(place)),
  );
</script>

<svg width={l} height={h} role="img" aria-label={etiquette} data-place={place.toFixed(2)}>
  {#each dessous as k (k)}<path d={chemin(images[k] ?? [], k)} />{/each}
  <path class="ici" d={chemin(courante, place)} />
  {#each devant as k (k)}<path d={chemin(images[k] ?? [], k)} />{/each}
</svg>

<style>
  svg {
    display: block;
  }
  path {
    fill: none;
    stroke: var(--piste);
    stroke-width: 1.1;
    stroke-opacity: 0.38;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .ici {
    stroke: var(--blanc);
    stroke-width: 2;
    stroke-opacity: 1;
  }
</style>
