<script lang="ts">
  // L'aspect d'une cellule, sans ses gestes : la légende, la valeur et son unité, la jauge. Cellule
  // s'en sert pour un réglage ; CelluleLibre, pour ce qui n'en est pas un.
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  import Jauge, { type Modulation } from './Jauge.svelte';

  interface Props extends HTMLAttributes<HTMLElement> {
    legende: string;
    texte: string | Snippet;
    unite?: string;
    place?: number | undefined;
    centre?: number | undefined;
    segments?: readonly [number, number] | undefined;
    modulation?: Modulation | undefined;
    tenue?: boolean;
    /** Ce réglage ne s'entend pas pour l'instant : l'écart d'un unisson à une voix. */
    sansEffet?: boolean;
    /** La première de sa rangée : pas de filet à sa gauche. */
    premiere?: boolean;
    balise?: 'div' | 'button';
    element?: HTMLElement | undefined;
  }
  let {
    legende,
    texte,
    unite = '',
    place,
    centre,
    segments,
    modulation,
    tenue = false,
    sansEffet = false,
    premiere = false,
    balise = 'div',
    element = $bindable(),
    ...reste
  }: Props = $props();
</script>

<svelte:element
  this={balise}
  type={balise === 'button' ? 'button' : undefined}
  bind:this={element}
  {...reste}
  class={['plaque', { tenue, premiere, sansEffet }]}
>
  <span class="legende">{legende}</span>
  <span class="valeur">
    {#if typeof texte === 'string'}{texte}{:else}{@render texte()}{/if}{#if unite !== ''}<span class="unite">
        {unite}
      </span>{/if}
  </span>
  <Jauge {place} {centre} {segments} {modulation} eteinte={sansEffet} />
</svelte:element>

<style>
  .plaque {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 7px 9px 9px;
    text-align: left;
    border-radius: 7px;
    cursor: pointer;
  }
  .plaque::before {
    content: '';
    position: absolute;
    left: 0;
    top: 11px;
    bottom: 11px;
    width: 1px;
    background: var(--filet);
  }
  .plaque.premiere::before,
  .plaque.tenue::before {
    display: none;
  }
  .plaque:hover {
    background: color-mix(in srgb, var(--releve) 50%, transparent);
  }
  .plaque.tenue {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  /* Le cadre blanc dit déjà où est le focus. */
  .plaque.tenue:focus-visible {
    outline: none;
  }
  .legende {
    font-size: 11px;
    line-height: 14px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--legende);
  }
  .tenue .legende {
    color: var(--second);
  }
  .valeur {
    display: block;
    height: 19px;
    font-size: 15px;
    line-height: 19px;
    font-weight: 620;
    white-space: nowrap;
    color: var(--texte);
  }
  .sansEffet .valeur {
    color: var(--discret);
  }
  .unite {
    margin-left: 3px;
    font-size: 11px;
    line-height: 1;
    font-weight: 500;
    color: var(--legende);
  }
</style>
