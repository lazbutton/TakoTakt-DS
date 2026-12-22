<script lang="ts">
  // Un module, comme une petite DS : l'écran en haut, la charnière, la façade et ses cellules.
  import type { Snippet } from 'svelte';

  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import Charniere from './Charniere.svelte';
  import Ecran from './Ecran.svelte';
  import Facade from './Facade.svelte';
  import Icone from './Icone.svelte';
  import { enTeinte } from './teintes';
  import Titre from './Titre.svelte';
  import Voyant from './Voyant.svelte';

  interface Props {
    titre: string;
    /** Le dessin de l'écran, posé en absolu. */
    ecran?: Snippet;
    /** La façade : des rangées de cellules. */
    children: Snippet;
    /** Ce qu'il est, à droite du titre (« Sinus »). */
    droite?: string | undefined;
    /** Le change : un chevron le dit. Reçoit le bouton, pour y ancrer un menu. */
    choisir?: ((ancre: HTMLElement) => void) | undefined;
    /** À la place de « droite » : des onglets, un choix, une poignée. */
    outils?: Snippet;
    allume?: boolean;
    basculer?: (() => void) | undefined;
    tenu?: boolean;
    /** La hauteur de l'écran. */
    hauteur?: number;
    /** Une autre teinte que celle de la piste : « citron » pour ce qui module. */
    teinte?: string | undefined;
  }
  let {
    titre,
    ecran,
    children,
    droite,
    choisir,
    outils,
    allume = true,
    basculer,
    tenu = false,
    hauteur = 118,
    teinte,
  }: Props = $props();
</script>

{#snippet nom()}
  <Voyant {allume} />
  <Titre ton={allume ? 'texte' : 'discret'}>{titre}</Titre>
{/snippet}

<section aria-label={titre} style={enTeinte(teinte)}>
  <Ecran {hauteur} {tenu}>
    {@render ecran?.()}
    <div class="tete">
      {#if basculer}
        <button
          type="button"
          class="nom"
          aria-label={TEXTES_COMPOSANTS.module.allumer(titre)}
          aria-pressed={allume}
          onclick={basculer}
        >
          {@render nom()}
        </button>
      {:else}
        <span class="nom">{@render nom()}</span>
      {/if}
      {#if droite !== undefined && choisir}
        <button
          type="button"
          class={['droite', { allume }]}
          aria-label={TEXTES_COMPOSANTS.module.choisir(titre, droite)}
          aria-haspopup="listbox"
          onclick={(e) => choisir(e.currentTarget)}
        >
          {droite}<span class="chevron"><Icone nom="bas" taille={13} /></span>
        </button>
      {:else if droite !== undefined}
        <span class={['droite', { allume }]}>{droite}</span>
      {/if}
    </div>
    {#if outils}<div class="outils">{@render outils()}</div>{/if}
  </Ecran>
  <Charniere />
  <Facade>{@render children()}</Facade>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    flex: 1;
  }
  .tete {
    position: absolute;
    left: 12px;
    right: 10px;
    top: 9px;
    height: 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  /* La ligne fait 18 de haut ; la cible, 26. */
  button {
    position: relative;
  }
  button::after {
    content: '';
    position: absolute;
    inset: -4px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .droite {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 550;
    white-space: nowrap;
    color: var(--discret);
  }
  .droite.allume {
    color: var(--texte);
  }
  .chevron {
    color: var(--legende);
  }
  .outils {
    position: absolute;
    right: 8px;
    top: 7px;
    display: flex;
    align-items: flex-start;
  }
  /* De petits onglets font 20 de haut, un rail 24 : tous deux centrés sur le titre. */
  .outils :global([role='radiogroup'].ecran) {
    margin-top: 1px;
  }
</style>
