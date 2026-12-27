<script lang="ts">
  // Le fader d'une place : ce que tient le fader de l'APC sous elle (fader_piste() d'outils/maquettes_compo.py). Il
  // porte un réglage du registre (le volume, le pano, un envoi, une macro, selon « Les faders ») et se règle comme
  // une cellule, de haut en bas. Son niveau se pose à côté : NiveauDePlace.
  import { reglage, versNorme, type IdReglage } from '../../../gen/registre';
  import type { Changer } from '../gestes';
  import { Manette } from '../manette.svelte';
  import Saisie from '../Saisie.svelte';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    /** Ce que dit un lecteur d'écran ; sans lui, le nom du réglage. */
    etiquette?: string | undefined;
    hauteur?: number;
    /** On n'entend pas la piste : sa course est grise. */
    eteint?: boolean;
    /** Un contrôleur le tient. */
    tenu?: boolean;
    prendre?: (() => void) | undefined;
  }
  let { id, valeur, changer, etiquette, hauteur = 92, eteint = false, tenu = false, prendre }: Props = $props();

  /** Le dessin : 20 de large, une poignée de 18 × 9. */
  const L = 20;
  const r = $derived(reglage(id));
  const y = $derived(2 + (hauteur - 4 - 9) * (1 - versNorme(r, valeur)));
  // La course à la souris est plus longue que le dessin : on règle au demi-décibel sans y penser.
  const manette = new Manette(() => ({ id, valeur, changer, prendre, pixels: 110, vertical: true, nom: etiquette }));
  const tient = $derived(tenu || manette.prise);
  let corps: HTMLElement | undefined = $state();
</script>

<div class="fader" data-reglage={id} style:height="{hauteur}px" {...manette.focus}>
  <div class="corps" bind:this={corps} {...manette.attributs} {...manette.evenements}>
    <svg width={L} height={hauteur} viewBox="0 0 {L} {hauteur}" aria-hidden="true" class={{ tient, eteint }}>
      <rect class="fond" x="8" y="2" width="4" height={hauteur - 4} rx="2" />
      <rect class="plein" x="8" y={y + 4} width="4" height={Math.max(hauteur - 2 - y - 4, 0)} rx="2" />
      <rect class="poignee" x="1" {y} width="18" height="9" rx="3" />
      <line x1="4.5" y1={y + 4.5} x2="14.5" y2={y + 4.5} />
    </svg>
  </div>
  {#if manette.ouverte}
    <div class="saisie">
      <Saisie
        {r}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) corps?.focus();
        }}
      />
    </div>
  {/if}
</div>

<style>
  .fader {
    position: relative;
    width: 20px;
    flex: none;
    touch-action: none;
  }
  .corps {
    border-radius: 6px;
    cursor: pointer;
  }
  .corps:focus-visible {
    outline: none;
  }
  svg {
    display: block;
  }
  .fond {
    fill: var(--ecran);
  }
  .plein {
    fill: var(--piste);
  }
  .eteint .plein {
    fill: var(--eteint);
  }
  .poignee {
    fill: var(--ivoire);
  }
  .tient .poignee {
    stroke: var(--blanc);
    stroke-width: 1.5;
  }
  line {
    stroke: var(--ivoire_ombre);
    stroke-width: 1.4;
    stroke-linecap: round;
  }
  /* La saisie est plus large que le fader : elle déborde vers la gauche, au milieu de sa course. */
  .saisie {
    position: absolute;
    z-index: 1;
    right: -4px;
    top: calc(50% - 11px);
    width: 64px;
    height: 22px;
  }
</style>
