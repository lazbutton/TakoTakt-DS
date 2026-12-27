<script lang="ts">
  // Une onde de −1 à 1 (e_onde() des maquettes) : sa ligne de zéro, ses temps, les voix de l'unisson derrière, son
  // aire. Les points se calculent par ecrans/son/ondes.ts (onde, recomposer) ou viennent du moteur.
  import { trace } from '../etages';

  interface Props {
    l: number;
    h: number;
    points: ArrayLike<number>;
    /** Les copies de l'unisson, derrière. */
    copies?: readonly ArrayLike<number>[];
    /** En combien de parts les traits verticaux coupent l'écran. */
    parts?: number;
    etiquette: string;
    teinte?: 'piste' | 'citron';
  }
  let { l, h, points, copies = [], parts = 4, etiquette, teinte = 'piste' }: Props = $props();
  const [MX, MY] = [10, 13];
  const d = $derived(trace(points, l, h, MX, MY));
</script>

<svg width={l} height={h} role="img" aria-label={etiquette} style:--c="var(--{teinte})">
  <line x1="8" y1={h / 2} x2={l - 8} y2={h / 2} />
  {#each { length: parts - 1 }, k (k)}
    <line x1={(l * (k + 1)) / parts} y1="8" x2={(l * (k + 1)) / parts} y2={h - 8} stroke-dasharray="2 5" />
  {/each}
  {#each copies as c, k (k)}<path class="copie" d={trace(c, l, h, MX, MY)} />{/each}
  <path class="aire" d="{d}L{l - MX},{h / 2}L{MX},{h / 2}Z" />
  <path {d} />
</svg>

<style>
  svg {
    display: block;
  }
  line {
    stroke: var(--filet);
    stroke-linecap: round;
  }
  path {
    fill: none;
    stroke: var(--c);
    stroke-width: 2.2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .copie {
    stroke-width: 1.3;
    stroke-opacity: 0.3;
  }
  .aire {
    stroke: none;
    fill: var(--c);
    fill-opacity: 0.14;
  }
</style>
