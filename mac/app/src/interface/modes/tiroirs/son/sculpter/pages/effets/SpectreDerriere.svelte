<script lang="ts">
  // Le spectre de la piste derrière un dessin gradué en fréquences : une barre par bande du moteur, à sa place sur
  // l'axe du dessin. C'est ce qui sort de la piste, après tous ses effets, pas ce qui entre dans celui-ci.
  import { SPECTRE } from '../../../../../../etat/regards.svelte';
  import type { Dessin } from './dessins';

  interface Props {
    /** En dB, des graves aux aigus. */
    bandes: readonly number[];
    place: NonNullable<Dessin['spectre']>;
    l: number;
    h: number;
  }
  let { bandes, place, l, h }: Props = $props();

  /** Le plancher montré, en dB : celui des spectres du Mixage. */
  const PLANCHER = -54;

  const d = $derived.by(() => {
    const octaves = Math.log(SPECTRE.a / SPECTRE.de) / bandes.length;
    const milieu = (i: number): number => SPECTRE.de * Math.exp(octaves * (i + 0.5));
    const largeur = 0.4 * (place.x(milieu(1)) - place.x(milieu(0)));
    return bandes
      .map((db, i) => {
        const hz = milieu(i);
        const haut = place.haut * Math.min(1 - db / PLANCHER, 1);
        if (haut <= 0 || hz < place.min || hz > place.max) return '';
        return `M${(place.x(hz) - largeur / 2).toFixed(1)} ${place.bas}v${(-haut).toFixed(1)}h${largeur.toFixed(1)}V${place.bas}Z`;
      })
      .join('');
  });
</script>

<svg width={l} height={h} viewBox="0 0 {l} {h}" aria-hidden="true"><path data-spectre {d} /></svg>

<style>
  svg {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    overflow: hidden;
    pointer-events: none;
  }
  path {
    fill: color-mix(in srgb, var(--piste) 30%, var(--ecran));
  }
</style>
