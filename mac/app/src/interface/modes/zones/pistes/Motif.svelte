<script lang="ts">
  // Le motif d'une piste en petit, dans sa place : le dessin de Miniature (composants/grille), en quelques traits au lieu
  // d'un rectangle par note (traitsDuMotif, geometrie.ts dit pourquoi). Un décor : c'est la place qui se touche.
  import type { Miniature } from '../../../ecrans/morceau/boucle';
  import { traitsDuMotif } from './geometrie';

  interface Props {
    mini: Miniature;
    largeur: number;
    hauteur: number;
    choisie: boolean;
    eteinte: boolean;
    /** Le pas où passe la lecture ; null : à l'arrêt. */
    lecture: number | null;
  }
  let { mini, largeur, hauteur, choisie, eteinte, lecture }: Props = $props();

  const traits = $derived(traitsDuMotif(mini.notes, mini.rangees, largeur, hauteur));
  const f1 = (x: number): number => Math.round(x * 10) / 10;
</script>

<svg width={largeur} height={hauteur} viewBox="0 0 {largeur} {hauteur}" aria-hidden="true" class={{ choisie, eteinte }}>
  <rect class="fond" x="0" y="0" width={largeur} height={hauteur} rx="6" />
  <g class="notes">
    {#each traits as t (t.cle)}<path d={t.d} fill-opacity={t.opacite * (eteinte ? 0.8 : 1)} />{/each}
  </g>
  {#each [1, 2, 3] as m (m)}
    <line class="mesure" x1={f1((m * largeur) / 4)} y1="3" x2={f1((m * largeur) / 4)} y2={hauteur - 3} />
  {/each}
  {#if lecture !== null}
    <line
      class="lecture"
      x1="0"
      y1="1.5"
      x2="0"
      y2={hauteur - 1.5}
      style:transform="translateX({f1(((lecture + 0.5) * largeur) / 64)}px)"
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
  .notes {
    fill: var(--piste);
  }
  .eteinte .notes {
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
