<script lang="ts">
  // Une molette et sa couronne de quinze diodes, comme celles de la BCR32 (couronne() des maquettes). Un dessin
  // seul : Molette le rend vivant.
  interface Props {
    /** De 0 à 1. */
    place: number;
    taille?: number;
    /** Depuis le milieu (un panoramique). */
    centre?: boolean;
    /** Ce qu'elle règle ne s'entend pas : les diodes en gris. */
    eteinte?: boolean;
    tenue?: boolean;
    /** De 0 à 1 : la valeur verrouillée ou modulée, en citron. */
    mod?: number | undefined;
  }
  let { place, taille = 44, centre = false, eteinte = false, tenue = false, mod }: Props = $props();

  const N = 15;
  const r = $derived(taille / 2);
  /** Le rayon des diodes, puis celui du bouton. */
  const rd = $derived(r - 2.6);
  const rb = $derived(r - 8.5);
  const angle = (t: number): number => ((135 + 270 * t) * Math.PI) / 180;
  const diodes = $derived.by(() => {
    const ici = place * (N - 1);
    const milieu = (N - 1) / 2;
    return Array.from({ length: N }, (_, k) => {
      const a = angle(k / (N - 1));
      const allumee = centre ? (milieu <= k && k <= ici + 0.25) || (ici - 0.25 <= k && k <= milieu) : k <= ici + 0.25;
      return {
        x: r + rd * Math.cos(a),
        y: r + rd * Math.sin(a),
        sorte: mod !== undefined && Math.abs(k - mod * (N - 1)) < 0.5 ? 'mod' : allumee ? 'allumee' : '',
      };
    });
  });
  const a = $derived(angle(place));
</script>

<svg width={taille} height={taille} viewBox="0 0 {taille} {taille}" aria-hidden="true" class={{ eteinte, tenue }}>
  {#each diodes as d, k (k)}<circle cx={d.x} cy={d.y} r={taille >= 40 ? 1.7 : 1.35} class={d.sorte} />{/each}
  <circle cx={r} cy={r} r={rb} class="bouton" />
  <line
    x1={r + (rb - 7.5) * Math.cos(a)}
    y1={r + (rb - 7.5) * Math.sin(a)}
    x2={r + (rb - 2.5) * Math.cos(a)}
    y2={r + (rb - 2.5) * Math.sin(a)}
  />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  circle {
    fill: var(--creux);
  }
  .allumee {
    fill: var(--piste);
  }
  .eteinte .allumee {
    fill: var(--eteint);
  }
  circle.mod {
    fill: var(--citron);
  }
  .bouton {
    fill: var(--releve);
    stroke: var(--bord);
    stroke-width: 1.5;
  }
  .tenue .bouton {
    stroke: var(--blanc);
  }
  line {
    stroke: var(--blanc);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .eteinte line {
    stroke: var(--discret);
  }
</style>
