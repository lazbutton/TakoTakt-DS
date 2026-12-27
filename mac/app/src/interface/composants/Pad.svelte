<script lang="ts">
  // Un pad de la grille, comme les pas de la DS : éteint, allumé à la teinte de la piste, blanc quand la
  // lecture y passe.
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLButtonAttributes, 'children' | 'class' | 'style'> {
    etiquette: string;
    allume: boolean;
    /** La lecture y passe. */
    joue?: boolean;
    /** De 0 à 1 : la vélocité d'un pas allumé. */
    force?: number;
    taille?: number;
    children?: Snippet;
  }
  let { etiquette, allume, joue = false, force = 1, taille = 34, children, ...reste }: Props = $props();
</script>

<button
  type="button"
  aria-label={etiquette}
  aria-pressed={allume}
  {...reste}
  class={{ allume, joue }}
  style:width="{taille}px"
  style:height="{taille}px"
  style:--force="{65 + 35 * force}%"
>
  {@render children?.()}
</button>

<style>
  button {
    flex: none;
    border-radius: 7px;
    background: var(--creux);
    color: var(--texte);
  }
  button:hover {
    box-shadow: inset 0 0 0 1.5px var(--discret);
  }
  .allume {
    background: color-mix(in srgb, var(--piste) var(--force), var(--creux));
    color: var(--encre);
  }
  .joue {
    background: var(--blanc);
    color: var(--encre);
  }
</style>
