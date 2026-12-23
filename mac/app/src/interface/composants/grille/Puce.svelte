<script lang="ts">
  // Une étiquette courte (puce() des maquettes) : la tonalité, la famille d'un son, « DS ». Teintée, elle prend la
  // teinte de la piste, ou la sienne ; pleine, elle en est remplie.
  import type { Snippet } from 'svelte';

  import { enTeinte } from '../teintes';
  import Icone from './Icone.svelte';
  import type { NomIcone } from './icones';

  interface Props {
    children: Snippet;
    teintee?: boolean;
    pleine?: boolean;
    teinte?: string | undefined;
    hauteur?: number;
    corps?: number;
    icone?: NomIcone | undefined;
  }
  let { children, teintee = false, pleine = false, teinte, hauteur = 22, corps = 11, icone }: Props = $props();
</script>

<span
  class={{ teintee: teintee || teinte !== undefined, pleine }}
  style={enTeinte(teinte)}
  style:height="{hauteur}px"
  style:border-radius="{hauteur}px"
  style:padding="0 {hauteur < 26 ? 8 : 10}px"
  style:font-size="{corps}px"
>
  {#if icone}<Icone nom={icone} taille={12} />{/if}{@render children()}
</span>

<style>
  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex: none;
    box-sizing: border-box;
    background: var(--releve);
    color: var(--second);
    font-weight: 650;
    white-space: nowrap;
  }
  .teintee {
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
    color: color-mix(in srgb, var(--blanc) 35%, var(--piste));
  }
  .pleine {
    background: var(--piste);
    color: var(--encre);
  }
</style>
