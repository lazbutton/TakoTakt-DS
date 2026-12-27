<script lang="ts">
  // Un pad : ce qu'on touche partout (pad() des maquettes). Éteint, c'est un creux ; allumé, il prend la teinte de sa
  // piste, plus ou moins fort selon la force de la note. Ses dix états : éteint, un temps, la lecture y passe, doux,
  // moyen, fort, la suite d'une note, tenu, verrouillé, où tomberait la note.
  //
  // C'est un <button>. « garde » en fait un div qui garde le focus après un clic (la fenêtre l'ôte à tout bouton
  // touché à la souris) : pour une grille qu'on parcourt aux flèches.
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'class' | 'style'> {
    /** Son nom pour un lecteur d'écran ; sans lui, le pad est un décor. */
    etiquette?: string | undefined;
    allume?: boolean;
    /** De 0 à 1 : la force de la note (forceDe(vélocité), ecrans/morceau/force.ts). */
    force?: number;
    /** La suite d'une note longue. */
    queue?: boolean;
    /** Choisi : un cadre blanc. */
    tenu?: boolean;
    /** La lecture y passe. */
    joue?: boolean;
    /** Le premier pas d'un temps. */
    temps?: boolean;
    /** Où tomberait la note. */
    fantome?: boolean;
    /** Il porte un verrou : un point citron. */
    verrou?: boolean;
    largeur?: number;
    hauteur?: number;
    rayon?: number;
    garde?: boolean;
    disabled?: boolean;
    children?: Snippet;
  }
  let {
    etiquette,
    allume = false,
    force = 1,
    queue = false,
    tenu = false,
    joue = false,
    temps = false,
    fantome = false,
    verrou = false,
    largeur = 56,
    hauteur = 34,
    rayon = 7,
    garde = false,
    disabled = false,
    children,
    ...reste
  }: Props = $props();

  /** teinte_pad() : pleine à partir de « fort », sinon mêlée à l'écran. */
  const part = $derived(force >= 1 ? 100 : 28 + 72 * Math.max(force, 0));
  const decor = $derived(etiquette === undefined);
</script>

<svelte:element
  this={garde ? 'div' : 'button'}
  type={garde ? undefined : 'button'}
  role={garde ? 'button' : undefined}
  tabindex={decor ? -1 : garde ? 0 : undefined}
  aria-label={etiquette}
  aria-hidden={decor ? true : undefined}
  aria-pressed={decor ? undefined : allume}
  aria-disabled={garde && disabled ? true : undefined}
  disabled={garde ? undefined : disabled}
  {...reste}
  class={{ pad: true, allume: allume && !queue, queue: allume && queue, tenu, joue, temps, fantome }}
  style:width="{largeur}px"
  style:height="{hauteur}px"
  style:border-radius="{rayon}px"
  style:--part="{part}%"
>
  {#if verrou}<span class="verrou"></span>{/if}
  {@render children?.()}
</svelte:element>

<style>
  .pad {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    box-sizing: border-box;
    padding: 0;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
    cursor: pointer;
  }
  .temps {
    background: color-mix(in srgb, var(--panneau) 90%, var(--ecran));
  }
  .joue {
    background: var(--releve);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bord) 50%, var(--filet));
  }
  .fantome {
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--piste) 50%, var(--ecran));
  }
  .allume {
    --fond: color-mix(in srgb, var(--piste) var(--part), var(--ecran));
    background: var(--fond);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--blanc) 32%, var(--fond)),
      inset 0 -2px 0 color-mix(in srgb, var(--nuit) 22%, var(--fond));
  }
  .queue {
    background: color-mix(in srgb, var(--piste) 34%, var(--ecran));
    box-shadow: none;
  }
  .tenu,
  .pad.tenu:focus-visible {
    outline: 2px solid var(--blanc);
    outline-offset: 1px;
  }
  .verrou {
    position: absolute;
    right: 4px;
    top: 4px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--citron);
  }
</style>
