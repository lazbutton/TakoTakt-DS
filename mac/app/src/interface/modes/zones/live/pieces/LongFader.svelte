<script lang="ts">
  // Le long fader d'une colonne (fader() des maquettes) : sa course, ses repères, sa poignée d'ivoire. Il porte un
  // réglage du registre et se règle comme une cellule, à la verticale : la poignée suit la souris.
  import { reglage, versNorme, type IdReglage } from '../../../../../gen/registre';
  import { Saisie, type Changer } from '../../../../composants/grille';
  import { Manette } from '../../../../composants/manette.svelte';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    /** Ce qu'il règle, et de quoi : pour un lecteur d'écran. */
    etiquette: string;
    hauteur?: number;
    largeur?: number;
    /** Depuis le milieu (un panoramique). */
    centre?: boolean;
    /** Ce qu'il règle ne s'entend pas : sa course est grise. */
    eteint?: boolean;
    /** Un contrôleur le tient. */
    tenu?: boolean;
    prendre?: (() => void) | undefined;
  }
  let {
    id,
    valeur,
    changer,
    etiquette,
    hauteur = 168,
    largeur = 40,
    centre = false,
    eteint = false,
    tenu = false,
    prendre,
  }: Props = $props();

  /** Les repères d'un volume, en dB ; ceux du reste, à chaque quart. */
  const DECIBELS = [6, 0, -6, -12, -24, -48];
  const QUARTS = [0, 0.25, 0.5, 0.75, 1];
  const r = $derived(reglage(id));
  const course = $derived(hauteur - 16);
  const hauteurDe = (place: number): number => 8 + course * (1 - place);
  const y = $derived(hauteurDe(versNorme(r, valeur)));
  const reperes = $derived((id === 'tranche.volume' ? DECIBELS.map((db) => versNorme(r, db)) : QUARTS).map(hauteurDe));
  const rempli = $derived.by(() => {
    if (!centre) return [y, hauteur - 6] as const;
    const milieu = hauteurDe(0.5);
    return [Math.min(milieu, y), Math.max(milieu, y)] as const;
  });
  const x = $derived(largeur / 2);

  const manette = new Manette(() => ({
    id,
    valeur,
    changer,
    prendre,
    pixels: course,
    vertical: true,
    nom: etiquette,
  }));
  let corps: HTMLElement | undefined = $state();
</script>

<div class="fader" data-reglage={id} {...manette.focus}>
  <div class="corps" bind:this={corps} {...manette.attributs} {...manette.evenements}>
    <svg width={largeur} height={hauteur} viewBox="0 0 {largeur} {hauteur}" aria-hidden="true">
      <rect class="fond" x={x - 2} y="6" width="4" height={hauteur - 12} rx="2" />
      <rect
        class={['plein', { eteint }]}
        x={x - 2}
        y={rempli[0]}
        width="4"
        height={Math.max(rempli[1] - rempli[0], 0)}
        rx="2"
      />
      {#each reperes as yr, i (i)}<line class="repere" x1={x - 12} y1={yr} x2={x - 7} y2={yr} />{/each}
      <rect class={['poignee', { tenu: tenu || manette.prise }]} x={x - 13} y={y - 8} width="26" height="16" rx="4" />
      <line class="trait" x1={x - 8} y1={y} x2={x + 8} y2={y} />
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
    flex: none;
    touch-action: none;
  }
  .corps {
    border-radius: 8px;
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
  .plein.eteint {
    fill: var(--eteint);
  }
  line {
    stroke-linecap: round;
  }
  .repere {
    stroke: var(--creux);
    stroke-width: 1;
  }
  .poignee {
    fill: var(--ivoire);
  }
  .poignee.tenu {
    stroke: var(--blanc);
    stroke-width: 1.5;
  }
  .trait {
    stroke: var(--ivoire_ombre);
    stroke-width: 2;
  }
  .saisie {
    position: absolute;
    z-index: 1;
    left: -18px;
    right: -18px;
    top: 50%;
    height: 24px;
    margin-top: -12px;
  }
</style>
