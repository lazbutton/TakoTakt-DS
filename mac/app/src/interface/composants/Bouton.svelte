<script lang="ts">
  // Un bouton : du texte, une icône, ou les deux ; plein, il prend la teinte de la piste (ou la sienne).
  // Sans texte, il lui faut une étiquette : le type l'exige.
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  import Icone from './Icone.svelte';
  import type { NomIcone } from './icones';
  import { enTeinte } from './teintes';

  type Nom = { children: Snippet; etiquette?: string } | { children?: undefined; etiquette: string };
  type Props = Nom & {
    icone?: NomIcone | undefined;
    plein?: boolean;
    hauteur?: number;
    /** Le corps du texte. */
    corps?: number;
    /** Les côtés ; sans rien, 13 avec du texte, un carré sans. */
    marge?: number | undefined;
    teinte?: string | undefined;
    /** Un bouton qui reste enfoncé. */
    enfonce?: boolean | undefined;
  } & Omit<HTMLButtonAttributes, 'children' | 'class' | 'style'>;
  let {
    children,
    etiquette,
    icone,
    plein = false,
    hauteur = 30,
    corps = 13,
    marge,
    teinte,
    enfonce,
    ...reste
  }: Props = $props();
  const cote = $derived(marge ?? (children ? 13 : Math.floor((hauteur - 15) / 2)));
</script>

<button
  type="button"
  aria-label={etiquette}
  aria-pressed={enfonce}
  {...reste}
  class={{ plein, enfonce }}
  style={enTeinte(teinte)}
  style:height="{hauteur}px"
  style:padding="0 {cote}px"
  style:font-size="{corps}px"
>
  {#if icone}<Icone nom={icone} taille={15} />{/if}{@render children?.()}
</button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: 7px;
    flex: none;
    border-radius: 8px;
    font-weight: 600;
    white-space: nowrap;
    background: var(--releve);
    color: var(--texte);
    box-shadow: inset 0 1px 0 var(--bord);
  }
  button:hover {
    background: var(--survol);
  }
  button:active {
    background: var(--bord);
  }
  .plein {
    background: var(--piste);
    color: var(--encre);
    box-shadow: none;
  }
  .plein:hover {
    background: color-mix(in srgb, var(--blanc) 14%, var(--piste));
  }
  .plein:active {
    background: color-mix(in srgb, var(--nuit) 14%, var(--piste));
  }
  .enfonce:not(.plein) {
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    color: var(--blanc);
  }
  button:disabled {
    background: var(--panneau);
    color: var(--discret);
    box-shadow: inset 0 0 0 1px var(--filet);
    cursor: default;
  }
</style>
