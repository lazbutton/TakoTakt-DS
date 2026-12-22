<script lang="ts">
  // Une cellule qui n'est pas un réglage du registre : le but d'un fil (« Hauteur ±34 »), un filtre
  // de la carte des sons. Un bouton, avec l'aspect d'une cellule.
  import type { Snippet } from 'svelte';

  import type { Modulation } from './Jauge.svelte';
  import Plaque from './Plaque.svelte';
  import { enTeinte } from './teintes';

  interface Props {
    legende: string;
    texte: string | Snippet;
    unite?: string;
    place?: number | undefined;
    centre?: number | undefined;
    segments?: readonly [number, number] | undefined;
    modulation?: Modulation | undefined;
    tenue?: boolean;
    sansEffet?: boolean;
    premiere?: boolean;
    part?: number;
    teinte?: string | undefined;
    onclick?: ((e: MouseEvent) => void) | undefined;
  }
  let { part = 1, teinte, legende, texte, onclick, ...reste }: Props = $props();
</script>

<div style={enTeinte(teinte)} style:flex-grow={part}>
  <Plaque balise="button" {legende} {texte} {onclick} {...reste} />
</div>

<style>
  div {
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
  }
</style>
