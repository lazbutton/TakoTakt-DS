<script lang="ts" module>
  export interface EtatMacro {
    nom: string;
    valeur: number;
    /** Elle attend qu'on tourne un bouton d'un clavier MIDI : ce qu'on lit à la place de son nom. */
    attend?: string | undefined;
    /** Le bouton qui la mène, pour sa bulle. */
    lien?: string | undefined;
  }
</script>

<script lang="ts">
  // Le bas de la fenêtre : les huit macros, puis de quoi jouer (les molettes et le clavier, ou les pads
  // de la batterie). Il ne pose que la mise en page : ce qui joue lui est donné.
  import type { Snippet } from 'svelte';

  import type { Changer } from './gestes';
  import Macro from './Macro.svelte';

  interface Props {
    macros: readonly EtatMacro[];
    changerMacro: (rang: number, ...reste: Parameters<Changer>) => void;
    /** Un clic droit sur une macro. */
    menuMacro?: ((rang: number, ancre: HTMLElement) => void) | undefined;
    /** Les molettes et le clavier, ou une grille de PadFrappe. */
    children: Snippet;
    hauteur?: number;
  }
  let { macros, changerMacro, menuMacro, children, hauteur = 138 }: Props = $props();
</script>

<footer style:height="{hauteur}px">
  <div class="macros">
    {#each macros as m, i (i)}
      <Macro
        numero={i + 1}
        nom={m.nom}
        valeur={m.valeur}
        attend={m.attend}
        lien={m.lien}
        menu={menuMacro && ((ancre) => menuMacro(i, ancre))}
        changer={(v, g) => changerMacro(i, v, g)}
      />
    {/each}
  </div>
  {@render children()}
</footer>

<style>
  footer {
    flex: none;
    box-sizing: border-box;
    display: flex;
    gap: 14px;
    padding: 12px;
    background: var(--nuit);
    border-top: 1px solid var(--filet);
  }
  .macros {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
</style>
