<script lang="ts">
  // Une réglette horizontale : un rail, ce qui est rempli, la poignée d'ivoire (glissiere() des maquettes). Elle
  // porte un réglage du registre, et se règle comme une cellule.
  import { reglage, type IdReglage } from '../../../gen/registre';
  import type { Changer } from '../gestes';
  import { Manette } from '../manette.svelte';
  import Saisie from '../Saisie.svelte';
  import { versNorme } from '../../etendue';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    largeur?: number;
    hauteur?: number;
    /** Depuis le milieu de la course du réglage. */
    centre?: boolean;
    /** Ce que lit un lecteur d'écran ; sans lui, le nom du réglage. */
    etiquette?: string | undefined;
    prendre?: (() => void) | undefined;
    /** Ce qui s'ajoute à la valeur dite : un volume en %, en dB. */
    detail?: string | undefined;
  }
  let {
    id,
    valeur,
    changer,
    largeur = 120,
    hauteur = 18,
    centre = false,
    etiquette,
    prendre,
    detail,
  }: Props = $props();

  const r = $derived(reglage(id));
  const place = $derived(versNorme(r, valeur));
  const de = $derived(centre ? Math.min(0.5, place) : 0);
  const a = $derived(centre ? Math.max(0.5, place) : place);
  const manette = new Manette(() => ({ id, valeur, changer, prendre, pixels: largeur, nom: etiquette, detail }));
  let rail: HTMLElement | undefined = $state();
</script>

<div class="glissiere" data-reglage={id} style:width="{largeur}px" style:height="{hauteur}px" {...manette.focus}>
  <div class={['rail', { tient: manette.prise }]} bind:this={rail} {...manette.attributs} {...manette.evenements}>
    <span class="fond"></span>
    <span class="plein" style:left="{de * 100}%" style:width="{(a - de) * 100}%"></span>
    <span class="poignee" style:left="calc({place * 100}% - 6px)"></span>
  </div>
  {#if manette.ouverte}
    <div class="saisie">
      <Saisie
        {r}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) rail?.focus();
        }}
      />
    </div>
  {/if}
</div>

<style>
  .glissiere {
    position: relative;
    flex: none;
    touch-action: none;
  }
  .rail {
    position: absolute;
    inset: 0;
    cursor: pointer;
  }
  .rail:focus-visible {
    outline: none;
  }
  .fond,
  .plein {
    position: absolute;
    top: calc(50% - 2px);
    height: 4px;
    border-radius: 2px;
  }
  .fond {
    left: 0;
    right: 0;
    background: var(--creux);
  }
  .plein {
    background: var(--piste);
  }
  .poignee {
    position: absolute;
    top: calc(50% - 7px);
    width: 12px;
    height: 14px;
    box-sizing: border-box;
    border-radius: 4px;
    background: var(--ivoire);
    box-shadow: 0 1px 2px var(--nuit);
  }
  .tient .poignee {
    box-shadow:
      0 1px 2px var(--nuit),
      0 0 0 1.5px var(--blanc);
  }
  .saisie {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(50% - 11px);
    height: 22px;
  }
</style>
