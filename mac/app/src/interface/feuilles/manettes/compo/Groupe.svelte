<script lang="ts">
  // Un titre, un filet, et ses gestes (groupe() et geste() des maquettes).
  import { Cap } from '../../../composants/grille';
  import Chip from './Chip.svelte';
  import type { Geste } from './geste';

  let { titre, gestes }: { titre: string; gestes: readonly Geste[] } = $props();
</script>

<section>
  <Cap>{titre}</Cap>
  <hr />
  {#each gestes as g, i (i)}
    <div class="geste" data-geste>
      <span class="touches">
        {#each g.touches as t, k (k)}
          {#if k > 0}<span class="plus" aria-hidden="true">+</span>{/if}
          {#if 'texte' in t}
            <Chip touche={t} />
          {:else}
            <span class="ou">
              {#each t as u (u.texte)}<Chip touche={u} />{/each}
            </span>
          {/if}
        {/each}
      </span>
      <span class="dit">
        <strong>{g.dit[0]}</strong>
        {#if g.dit[1]}<span>{g.dit[1]}</span>{/if}
      </span>
    </div>
  {/each}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  hr {
    width: 100%;
    height: 1px;
    margin: 0;
    border: 0;
    background: var(--filet);
  }
  .geste {
    display: flex;
    min-height: 32px;
    align-items: center;
    gap: 10px;
  }
  .touches {
    display: flex;
    flex: none;
    width: 158px;
    align-items: center;
    gap: 5px;
  }
  .ou {
    display: flex;
    gap: 3px;
  }
  .plus {
    color: var(--discret);
    font-size: 12px;
    font-weight: 700;
  }
  .dit {
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    gap: 1px;
  }
  strong {
    color: var(--blanc);
    font-size: 13px;
    font-weight: 650;
    line-height: 17px;
  }
  .dit > span {
    color: var(--legende);
    font-size: 11.5px;
    font-weight: 500;
    line-height: 15px;
  }
</style>
