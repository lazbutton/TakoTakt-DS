<script lang="ts">
  // Ce qu'on voit en haut d'une tranche (spectre_tranche() des maquettes) : son spectre, et la courbe de ses
  // Égaliseurs allumés. Le moteur ne calcule le spectre que tant que Mixer est montré.
  import { barresDe } from './tranches';

  interface Props {
    /** Les bandes du spectre, de 40 Hz à 16 kHz ; vide : le moteur n'a rien dit. */
    bandes: readonly number[];
    /** La courbe de l'égaliseur, en dB, sur la même échelle ; sans égaliseur : rien. */
    courbe?: readonly number[] | undefined;
    hauteur?: number;
    etiquette: string;
  }
  let { bandes, courbe, hauteur = 76, etiquette }: Props = $props();

  let largeur = $state(120);
  const barres = $derived(barresDe(bandes));
  const pas = $derived((largeur - 12) / Math.max(barres.length, 1));
  const trait = $derived.by(() => {
    if (courbe === undefined || courbe.length < 2) return '';
    const fin = courbe.length - 1;
    return courbe
      .map((db, i) => {
        const x = 6 + ((largeur - 12) * i) / fin;
        const y = Math.min(Math.max(hauteur * 0.46 - db * 1.7, 4), hauteur - 6);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join('');
  });
</script>

<div class="spectre" style:height="{hauteur}px" bind:clientWidth={largeur} role="img" aria-label={etiquette}>
  <svg width={largeur} height={hauteur} aria-hidden="true">
    {#each barres as a, k (k)}
      {#if a > 0}
        <rect
          x={6 + k * pas}
          y={hauteur - 6 - a * (hauteur - 14)}
          width={pas - 1.4}
          height={a * (hauteur - 14)}
          rx="1"
        />
      {/if}
    {/each}
    {#if trait !== ''}<path d={trait} />{/if}
  </svg>
</div>

<style>
  .spectre {
    flex: none;
    overflow: hidden;
    border-radius: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  svg {
    display: block;
  }
  rect {
    fill: var(--piste);
    opacity: 0.75;
  }
  path {
    fill: none;
    stroke: var(--blanc);
    stroke-width: 1.6;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
</style>
