<script lang="ts">
  // Les fils : de la charnière de la DS à chaque ligne de ce qui arrive.
  interface Props {
    teintes: readonly string[];
    largeur: number;
    /** Le milieu de la console, d'où ils partent. */
    depart: number;
    /** Le haut de la première ligne, la hauteur d'une ligne, l'écart entre deux. */
    haut: number;
    ligne: number;
    ecart: number;
  }
  let { teintes, largeur, depart, haut, ligne, ecart }: Props = $props();

  const POINTS = 31;
  const fils = $derived(
    teintes.map((teinte, i) => {
      const y1 = haut + i * (ligne + ecart) + ligne / 2;
      const y0 = depart + (i - (teintes.length - 1) / 2) * 4.2;
      const points = Array.from({ length: POINTS }, (_, k) => {
        const u = k / (POINTS - 1);
        return `${(largeur * u).toFixed(1)} ${(y0 + (y1 - y0) * u * u * (3 - 2 * u)).toFixed(1)}`;
      });
      return { teinte, y1, d: `M${points.join(' ')}` };
    }),
  );
</script>

<svg width={largeur} height="100%" aria-hidden="true">
  {#each fils as f, i (i)}
    <g style:color="var(--{f.teinte})">
      <path d={f.d} />
      <circle cx={largeur} cy={f.y1} r="4" />
    </g>
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    overflow: visible;
    position: relative;
    z-index: 1;
    pointer-events: none;
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  circle {
    fill: currentColor;
  }
</style>
