<script lang="ts">
  // Une icône de la nouvelle interface, de la couleur du texte qui l'entoure (icone() des maquettes). Elle ne dit
  // rien aux lecteurs d'écran : c'est le bouton qui la porte qui a un nom.
  import type { Forme } from '../icones';
  import { ICONES, type NomIcone } from './icones';

  interface Props {
    nom: NomIcone;
    taille?: number;
    epaisseur?: number;
  }
  let { nom, taille = 16, epaisseur = 1.6 }: Props = $props();
  const formes: readonly Forme[] = $derived(ICONES[nom]);
</script>

<svg width={taille} height={taille} viewBox="0 0 16 16" stroke-width={epaisseur} aria-hidden="true">
  {#each formes as f, i (i)}
    {const fill = $derived(f.plein === undefined ? undefined : 'currentColor')}
    {const stroke = $derived(f.plein === 'pleine' ? 'none' : undefined)}
    {#if 'd' in f}
      <path d={f.d} {fill} {stroke} stroke-width={f.trait} />
    {:else if 'rond' in f}
      <circle cx={f.rond[0]} cy={f.rond[1]} r={f.rond[2]} {fill} {stroke} stroke-width={f.trait} />
    {:else}
      <rect
        x={f.rect[0]}
        y={f.rect[1]}
        width={f.rect[2]}
        height={f.rect[3]}
        rx={f.rect[4]}
        {fill}
        {stroke}
        stroke-width={f.trait}
      />
    {/if}
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
