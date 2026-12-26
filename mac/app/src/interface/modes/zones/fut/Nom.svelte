<script lang="ts">
  // ‹ le nom, et d'où il vient › : celui du fût, ou celui du kit, qu'on touche pour les voir tous.
  import { BoutonNu, Etiquette } from '../../../composants/grille';
  import { FENETRE } from '../../../textes/fenetre';

  interface Props {
    /** La molette centrale du MiniLab passe d'un son à l'autre : son cadre. */
    repere?: boolean;
    nom: string;
    dessous: string;
    precedent: string;
    suivant: string;
    voisin: (sens: 1 | -1) => void;
    /** « aide » : la clé de sa ligne d'aide ; sans elle, celle du kit. */
    ouvrir?:
      | {
          readonly etiquette: string;
          readonly ouvert: boolean;
          readonly faire: (ancre: HTMLElement) => void;
          readonly aide?: string;
          readonly liste?: boolean;
        }
      | undefined;
  }
  let { repere = false, nom, dessous, precedent, suivant, voisin, ouvrir }: Props = $props();
</script>

{#snippet dit()}
  <span class="nom">{nom}</span>
  <span class="dessous">{dessous}</span>
{/snippet}

<div class={['rang', { repere }]}>
  <span data-aide="futs-voisin"><BoutonNu icone="gauche" etiquette={precedent} onclick={() => voisin(-1)} /></span>
  {#if ouvrir}
    <button
      type="button"
      class="dit"
      aria-label={ouvrir.etiquette}
      aria-expanded={ouvrir.ouvert}
      aria-haspopup={ouvrir.liste === true ? 'listbox' : undefined}
      data-aide={ouvrir.aide ?? 'futs-nom-du-kit'}
      data-nom-du-son={ouvrir.liste === true ? '' : undefined}
      onclick={(e) => ouvrir.faire(e.currentTarget)}
    >
      {@render dit()}
    </button>
  {:else}
    <div class="dit" data-nom-du-son>{@render dit()}</div>
  {/if}
  <span data-aide="futs-voisin"><BoutonNu icone="droite" etiquette={suivant} onclick={() => voisin(1)} /></span>
  {#if repere}<Etiquette gauche={12}>{FENETRE.dock.molette}</Etiquette>{/if}
</div>

<style>
  .rang {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
    height: 40px;
    position: relative;
    padding: 0 8px;
    margin: 0 -8px;
    border-radius: 12px;
  }
  /* Le nom, au milieu, passe sous l'étiquette. */
  .repere {
    height: 47px;
    padding-top: 7px;
    box-sizing: border-box;
    box-shadow: inset 0 0 0 1.5px var(--bord);
  }
  .dit {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 40px;
    border-radius: 10px;
    line-height: 1.25;
  }
  button.dit:hover {
    background: color-mix(in srgb, var(--releve) 60%, transparent);
  }
  .nom,
  .dessous {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nom {
    font-size: 17px;
    font-weight: 710;
    color: var(--blanc);
  }
  .dessous {
    font-size: 11.5px;
    font-weight: 520;
    color: var(--legende);
  }
</style>
