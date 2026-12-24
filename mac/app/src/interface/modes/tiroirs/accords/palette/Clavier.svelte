<script lang="ts">
  // Les notes de l'accord, telles qu'elles sonnent, sur un petit clavier (clavier() des maquettes).
  import { ACCORDS } from '../../../../textes/accords';
  import { nomDeNote } from '../../../../composants/grille';
  import { NB_BLANCHES, premiereTouche, touchesDepuis } from './harmonie';

  let { tonique, notes }: { tonique: number; notes: readonly number[] } = $props();

  const [L, H] = [256, 62];
  const large = L / NB_BLANCHES;
  const touches = $derived(touchesDepuis(premiereTouche(tonique, notes)));
</script>

<svg width={L} height={H} role="img" aria-label={ACCORDS.couleur.clavier(notes.map(nomDeNote).join(' '))}>
  {#each touches.blanches as n, k (n)}
    <rect
      class={['blanche', { tenue: notes.includes(n) }]}
      x={k * large + 0.75}
      y="0"
      width={large - 1.5}
      height={H}
      rx="2.5"
    />
  {/each}
  {#each touches.noires as { note, apres } (note)}
    <rect
      class={['noire', { tenue: notes.includes(note) }]}
      x={(apres + 1) * large - large * 0.3}
      y="0"
      width={large * 0.6}
      height={H * 0.6}
      rx="2"
    />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    overflow: hidden;
  }
  .blanche {
    fill: var(--ivoire);
  }
  .noire {
    fill: var(--nuit);
    stroke: var(--nuit);
    stroke-width: 1;
  }
  .blanche.tenue,
  .noire.tenue {
    fill: var(--piste);
  }
</style>
