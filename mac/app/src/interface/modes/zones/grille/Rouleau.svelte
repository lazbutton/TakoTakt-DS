<script lang="ts">
  // Les mêmes pas en rouleau (rouleau2() des maquettes) : une note, un trait. Pour les mesures qui ne tiennent pas en
  // pads. Un dessin : ses gestes sont ceux des pads, la surface les prend.
  import { ecriture } from './ecriture.svelte';
  import { hauteurDuTrait, xDe, yDe } from './geometrie';
  import { traitsDe } from './grille';

  const v = $derived(ecriture.vue);
  const d = $derived(ecriture.disposition);
  const eteintes = $derived(ecriture.eteintes);
  const rangees = $derived(ecriture.noms);
  const parMesure = $derived(v.colonnes.length / v.mesures);
  const traits = $derived(traitsDe(v));
  const hn = $derived(hauteurDuTrait(d.ph));
  const part = (force: number): number => (force >= 1 ? 100 : 28 + 72 * Math.max(force, 0));

  const lignes = $derived(
    v.colonnes.filter((x) => x.temps && x.c > 0).map(({ c }) => ({ c, mesure: c % parMesure === 0 })),
  );
  const cadres = $derived(
    ecriture.cadres.flatMap(({ c, r }) => {
      if (r === null) return [];
      const l = traits.find((t) => t.c === c && t.r === r)?.colonnes ?? 1;
      return [{ c, r, l }];
    }),
  );
</script>

<svg width={d.largeur} height={d.hauteur} viewBox="0 0 {d.largeur} {d.hauteur}" aria-hidden="true">
  {#each rangees as x, r (r)}
    <rect
      class={{ rangee: true, tonique: x.tonique }}
      x="0"
      y={yDe(d, r) + 1}
      width={d.largeur}
      height={d.ph - 2}
      rx="5"
    />
  {/each}
  {#each lignes as t (t.c)}
    <line
      class={{ mesure: t.mesure }}
      x1={xDe(d, t.c)}
      x2={xDe(d, t.c)}
      y1={t.mesure ? 0 : 2}
      y2={d.hauteur - (t.mesure ? 0 : 2)}
    />
  {/each}
  {#each traits as t (`${t.c} ${t.r}`)}
    {const eteint = $derived(eteintes[t.r] === true)}
    <g
      class={{ eteint, redite: t.redite, hors: t.hors !== null }}
      style:--part="{part(eteint ? t.force * 0.6 : t.force)}%"
    >
      <rect
        class="note"
        x={xDe(d, t.c) + 1.5}
        y={yDe(d, t.r) + (d.ph - hn) / 2}
        width={Math.max(t.colonnes * d.pw - 3, 2)}
        height={hn}
        rx={Math.min(5, hn / 3)}
      />
      {#if t.tete && d.pw >= 9}
        <rect class="tete" x={xDe(d, t.c) + 1.5} y={yDe(d, t.r) + (d.ph - hn) / 2} width="3.5" height={hn} rx="1.5" />
      {/if}
      {#if t.verrou}<circle
          class="verrou"
          cx={xDe(d, t.c) + t.colonnes * d.pw - 5}
          cy={yDe(d, t.r) + (d.ph - hn) / 2 + 4}
          r="2.5"
        />{/if}
    </g>
  {/each}
  {#each cadres as q (`${q.c} ${q.r}`)}
    <rect
      class="cadre"
      x={xDe(d, q.c) - 0.5}
      y={yDe(d, q.r) + (d.ph - hn) / 2 - 2}
      width={q.l * d.pw + 1}
      height={hn + 4}
      rx="6"
    />
  {/each}
  {#if ecriture.joue >= 0}
    <line
      class="lecture"
      x1="0"
      x2="0"
      y1="0"
      y2={d.hauteur}
      style:transform="translateX({xDe(d, ecriture.joue) + d.pw / 2}px)"
    />
  {/if}
</svg>

<style>
  svg {
    display: block;
    --vive: var(--piste);
  }
  .rangee {
    fill: color-mix(in srgb, var(--panneau) 35%, var(--ecran));
  }
  .tonique {
    fill: color-mix(in srgb, var(--panneau) 95%, var(--ecran));
  }
  line {
    stroke: var(--filet);
    stroke-width: 1;
    stroke-linecap: round;
  }
  line.mesure {
    stroke: var(--bord);
    stroke-width: 1.5;
  }
  .eteint {
    --piste: color-mix(in srgb, var(--vive) 25%, var(--eteint));
  }
  .redite {
    opacity: 0.5;
  }
  g {
    --fond: color-mix(in srgb, var(--piste) var(--part), var(--ecran));
  }
  .note {
    fill: var(--fond);
  }
  .hors .note {
    fill: color-mix(in srgb, var(--piste) 26%, var(--ecran));
    stroke: var(--piste);
    stroke-width: 1.5;
  }
  .tete {
    fill: color-mix(in srgb, var(--blanc) 50%, var(--fond));
  }
  .verrou {
    fill: var(--citron);
  }
  .cadre {
    fill: none;
    stroke: var(--blanc);
    stroke-width: 2;
  }
  line.lecture {
    stroke: var(--vert);
    stroke-width: 2;
  }
</style>
