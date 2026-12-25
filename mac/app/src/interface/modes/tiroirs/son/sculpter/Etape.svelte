<script lang="ts">
  // Un étage du fil (etape() des maquettes) : son nom, ce qu'il en dit, ce qu'on y voit passer. Un clic mène à ses
  // réglages.
  import type { Snippet } from 'svelte';

  import { Cap } from '../../../../composants/grille';

  interface Props {
    nom: string;
    detail: string;
    /** Le même, quand la fenêtre est étroite. */
    court?: string | undefined;
    /** Sa page est ouverte. */
    ici: boolean;
    aller: () => void;
    etiquette?: string | undefined;
    /** La largeur de la base, en points ; sans elle, les étages se partagent la place. */
    base?: number | undefined;
    citron?: boolean;
    children: Snippet;
  }
  let { nom, detail, court, ici, aller, etiquette, base, citron = false, children }: Props = $props();
</script>

<button
  type="button"
  class={{ ici, citron }}
  style:flex={base === undefined ? '1 1 0' : `0 0 ${base}px`}
  aria-label={etiquette ?? nom}
  aria-pressed={ici}
  onclick={aller}
>
  <span class="ligne">
    <Cap ton={ici ? 'blanc' : 'second'} taille={10.5}>{nom}</Cap>
    <span class={['detail', { long: court !== undefined }]}>{detail}</span>
    {#if court !== undefined}<span class="detail court">{court}</span>{/if}
  </span>
  {@render children()}
</button>

<style>
  button {
    min-width: 0;
    height: 62px;
    box-sizing: border-box;
    padding: 7px 10px 5px;
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: var(--panneau);
    text-align: left;
    /* Le dessin prend la couleur du texte ; les mots ont la leur. */
    color: color-mix(in srgb, var(--piste) 70%, var(--panneau));
  }
  .ici {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--piste);
    color: var(--piste);
  }
  .citron {
    color: var(--citron);
  }
  .citron.ici {
    box-shadow: inset 0 0 0 1.5px var(--citron);
  }
  button:hover:not(.ici) {
    background: color-mix(in srgb, var(--releve) 55%, var(--panneau));
  }
  .ligne {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .detail {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: right;
    font-size: 10.5px;
    font-weight: 520;
    color: var(--legende);
  }
  .court {
    display: none;
  }
  @media (max-width: 1300px) {
    .long {
      display: none;
    }
    .court {
      display: block;
    }
    button {
      padding-inline: 8px;
    }
  }
</style>
