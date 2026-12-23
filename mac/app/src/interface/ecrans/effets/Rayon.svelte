<script lang="ts">
  // La bibliothèque des effets, par familles, sous la chaîne : on les glisse dans un emplacement, ou on les
  // clique pour les poser dans le premier libre. Tout vient du registre.
  import { Titre } from '../../composants';
  import { EFFETS as T } from '../../textes/effets';
  import { FAMILLES } from './facade';
  import type { Glisser } from './glisser.svelte';

  interface Props {
    glisser: Glisser;
    ajouter: (sorte: string) => void;
    /** La piste joue par la console DS : ses effets se taisent. */
    coteDs: boolean;
    /** La fenêtre est basse. */
    serre: boolean;
  }
  let { glisser, ajouter, coteDs, serre }: Props = $props();
</script>

<div
  class={['rayon', { serre, vise: glisser.cible === 'bibliotheque' && typeof glisser.tenu?.depuis === 'number' }]}
  role="group"
  aria-label={T.bibliotheque}
  data-bibliotheque
>
  {#each FAMILLES as f (f.nom)}
    <div
      class="famille"
      role="group"
      aria-label={f.nom}
      style:flex-grow={f.effets.length + (f.effets.length < 7 ? 1 : 0)}
    >
      <Titre>{f.nom}</Titre>
      <div class="puces">
        {#each f.effets as m (m.module)}
          <button
            type="button"
            aria-label={T.poser(m.nom)}
            data-effet={m.module}
            onpointerdown={(e) => glisser.appuyer(e, m.module, null)}
            onclick={() => {
              if (!glisser.aGlisse) ajouter(m.module);
            }}
          >
            {m.nom}
          </button>
        {/each}
      </div>
    </div>
  {/each}
  {#if coteDs}<p class="ds" title={T.coteDsDit}>{T.coteDs}</p>{/if}
</div>

<style>
  .rayon {
    position: relative;
    flex: none;
    height: 94px;
    margin-top: 10px;
    box-sizing: border-box;
    display: flex;
    gap: 18px;
    padding: 9px 14px 0;
    overflow: hidden;
    border-radius: 11px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
  }
  .vise {
    outline: 1.5px dashed var(--piste);
  }
  .famille {
    flex-basis: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .puces {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  button {
    height: 26px;
    padding: 0 10px;
    border-radius: 7px;
    background: var(--releve);
    font-size: 12px;
    font-weight: 550;
    white-space: nowrap;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  button:hover {
    background: var(--survol);
  }
  .ds {
    position: absolute;
    right: 14px;
    top: 9px;
    margin: 0;
    font-size: 11px;
    color: var(--discret);
  }
  .serre {
    height: 78px;
    padding-top: 7px;
  }
  .serre .famille {
    gap: 5px;
  }
  .serre .puces {
    gap: 4px 5px;
  }
  .serre button {
    height: 22px;
  }
  @media (max-width: 1360px) {
    .rayon {
      gap: 12px;
      padding-inline: 10px;
    }
    button {
      padding: 0 7px;
      font-size: 11px;
    }
  }
</style>
