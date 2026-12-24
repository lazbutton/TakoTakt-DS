<script lang="ts">
  // Le motif d'une piste en petit (vignette() d'outils/maquettes_compo.py) : ses notes sur quatre mesures, les traits
  // des mesures, la lecture. Ce qu'elle dessine vient de miniatureDe (ecrans/morceau/boucle.ts) : la même loi que la boucle
  // d'aujourd'hui, donc que la grille. Un décor : c'est ce qui la porte qui se touche et se nomme.
  interface Note {
    readonly pas: number;
    /** Comptée du bas. */
    readonly rangee: number;
    readonly duree: number;
    /** De 0 à 1. */
    readonly force: number;
  }
  interface Props {
    notes: readonly Note[];
    rangees: number;
    largeur?: number;
    hauteur?: number;
    /** Le premier pas montré, et combien : 0 et 64 pour le motif entier, une mesure sous la grille. */
    debut?: number;
    pas?: number;
    /** La piste est choisie : son fond prend un peu de sa teinte. */
    choisie?: boolean;
    /** On ne l'entend pas : ses notes sont grises. */
    eteinte?: boolean;
    /** Le pas où passe la lecture ; null : à l'arrêt, ou ailleurs. */
    lecture?: number | null;
    /** Dans une tranche : des coins de 7, des traits plus courts. */
    grande?: boolean;
    /** Sans son fond ni les traits de ses mesures : une mesure du motif, dans son bouton. */
    nue?: boolean;
    /** De 0 à 1 : une mesure qu'on ne regarde pas est plus pâle. */
    opacite?: number;
  }
  let {
    notes,
    rangees,
    largeur = 94,
    hauteur = 28,
    debut = 0,
    pas = 64,
    choisie = false,
    eteinte = false,
    lecture = null,
    grande = false,
    nue = false,
    opacite = 1,
  }: Props = $props();

  /** Une décimale au plus, comme f1() des maquettes. */
  const f1 = (x: number): number => Math.round(x * 10) / 10;
  const u = $derived(largeur / pas);
  const hr = $derived((hauteur - 6) / rangees);
  const o = $derived(opacite * (eteinte ? 0.8 : 1));
  const dessin = $derived(
    notes.flatMap((n) => {
      const a = Math.max(n.pas, debut);
      const z = Math.min(n.pas + n.duree, debut + pas);
      if (z <= a) return [];
      return [
        {
          x: f1((a - debut) * u + 0.6),
          y: f1(3 + (rangees - 1 - n.rangee) * hr + 0.3),
          l: f1(Math.max((z - a) * u - 1.2, 1.3)),
          h: f1(Math.max(hr - 0.6, 1.5)),
          o: o * (n.force >= 1 ? 1 : n.force > 0.5 ? 0.78 : 0.55),
        },
      ];
    }),
  );
  const marge = $derived(grande ? 4 : 3);
  const bord = $derived(grande ? 2 : 1.5);
  const tete = $derived(lecture === null || lecture < debut || lecture >= debut + pas ? null : lecture - debut);
</script>

<svg width={largeur} height={hauteur} viewBox="0 0 {largeur} {hauteur}" aria-hidden="true" class={{ choisie, eteinte }}>
  {#if !nue}<rect class="fond" x="0" y="0" width={largeur} height={hauteur} rx={grande ? 7 : 6} />{/if}
  {#each dessin as d, i (i)}
    <rect class="note" x={d.x} y={d.y} width={d.l} height={d.h} rx="0.8" fill-opacity={d.o} />
  {/each}
  {#if !nue}
    {#each [1, 2, 3] as m (m)}
      <line class="mesure" x1={f1((m * largeur) / 4)} y1={marge} x2={f1((m * largeur) / 4)} y2={hauteur - marge} />
    {/each}
  {/if}
  {#if tete !== null}
    <line
      class="lecture"
      x1="0"
      y1={bord}
      x2="0"
      y2={hauteur - bord}
      style:transform="translateX({f1((tete + 0.5) * u)}px)"
    />
  {/if}
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  .fond {
    fill: var(--ecran);
  }
  .choisie .fond {
    fill: color-mix(in srgb, var(--piste) 10%, var(--ecran));
  }
  .note {
    fill: var(--piste);
  }
  .eteinte .note {
    fill: var(--eteint);
  }
  line {
    stroke-linecap: round;
  }
  .mesure {
    stroke: var(--filet);
    stroke-width: 1;
  }
  .lecture {
    stroke: var(--vert);
    stroke-width: 1.5;
  }
</style>
