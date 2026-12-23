<script lang="ts">
  // Une zone de l'écran : un fond de façade, des coins ronds (carte() des maquettes). Ce qu'on y pose décide du
  // reste : « marge » est sa marge intérieure, telle que l'écrit une feuille de style.
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'style'> {
    children?: Snippet;
    marge?: string;
    rayon?: number;
    /** Sur un panneau plutôt que sur la façade : une carte dans une carte. */
    panneau?: boolean;
    /** Elle prend la place qui reste. */
    souple?: boolean;
  }
  let { children, marge = '0', rayon = 14, panneau = false, souple = false, ...reste }: Props = $props();
</script>

<div {...reste} class={{ carte: true, panneau, souple }} style:padding={marge} style:border-radius="{rayon}px">
  {@render children?.()}
</div>

<style>
  .carte {
    position: relative;
    box-sizing: border-box;
    flex: none;
    background: var(--facade);
  }
  .panneau {
    background: var(--panneau);
  }
  .souple {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
</style>
