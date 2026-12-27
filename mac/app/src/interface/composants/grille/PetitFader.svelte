<script lang="ts">
  // Un fader court : ceux de la tranche, dans le dock (petit_fader() des maquettes). Il porte un réglage du
  // registre, et se règle comme une cellule, de haut en bas.
  import { ecrireEnLigne, reglage, versNorme, type IdReglage } from '../../../gen/registre';
  import type { Changer } from '../gestes';
  import { Manette } from '../manette.svelte';
  import Saisie from '../Saisie.svelte';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    /** Ce qu'on lit dessous ; sans lui, le nom du réglage. */
    nom?: string | undefined;
    etiquette?: string | undefined;
    /** Depuis le milieu (un panoramique). */
    centre?: boolean;
    /** Ce qui s'écrit à la place de la valeur (« C », pour un panoramique au centre). */
    texte?: string | undefined;
    largeur?: number;
    /** Un contrôleur le tient. */
    tenu?: boolean;
    prendre?: (() => void) | undefined;
  }
  let {
    id,
    valeur,
    changer,
    nom,
    etiquette,
    centre = false,
    texte,
    largeur = 56,
    tenu = false,
    prendre,
  }: Props = $props();

  /** Le dessin : 46 × 44, une course de 30. */
  const [L, H] = [46, 44];
  const COURSE = H - 14;
  const r = $derived(reglage(id));
  const y = $derived(2 + COURSE * (1 - versNorme(r, valeur)));
  const rempli = $derived.by(() => {
    if (!centre) return [y + 5, H - 2] as const;
    const milieu = 2 + COURSE * 0.5 + 5;
    return [Math.min(milieu, y + 5), Math.max(milieu, y + 5)] as const;
  });
  // La course à la souris est plus longue que le dessin : on règle au demi-décibel sans y penser.
  const manette = new Manette(() => ({
    id,
    valeur,
    changer,
    prendre,
    pixels: 110,
    vertical: true,
    nom: etiquette ?? nom,
  }));
  const tient = $derived(tenu || manette.prise);
  let corps: HTMLElement | undefined = $state();
</script>

<div class="fader" data-reglage={id} style:width="{largeur}px" {...manette.focus}>
  <div class="corps" bind:this={corps} {...manette.attributs} {...manette.evenements}>
    <svg width={L} height={H} viewBox="0 0 {L} {H}" aria-hidden="true" class={{ tient }}>
      <rect class="fond" x={L / 2 - 2} y="2" width="4" height={H - 4} rx="2" />
      <rect class="plein" x={L / 2 - 2} y={rempli[0]} width="4" height={Math.max(rempli[1] - rempli[0], 0)} rx="2" />
      <rect class="poignee" x={L / 2 - 10} {y} width="20" height="10" rx="3" />
      <line x1={L / 2 - 6} y1={y + 5} x2={L / 2 + 6} y2={y + 5} />
    </svg>
    <span class="nom">{nom ?? r.nom}</span>
    <span class="valeur">{texte ?? ecrireEnLigne(r, valeur)}</span>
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
    min-width: 0;
    touch-action: none;
  }
  .corps {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    border-radius: 8px;
    cursor: pointer;
  }
  .corps:focus-visible {
    outline: none;
  }
  svg {
    display: block;
    flex: none;
  }
  .fond {
    fill: var(--ecran);
  }
  .plein {
    fill: var(--piste);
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
    stroke-width: 1.6;
    stroke-linecap: round;
  }
  .nom,
  .valeur {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    line-height: 13px;
  }
  .nom {
    font-weight: 600;
    color: var(--second);
  }
  .valeur {
    font-weight: 550;
    color: var(--legende);
  }
  .saisie {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -5px;
    height: 22px;
  }
</style>
