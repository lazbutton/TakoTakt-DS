<script lang="ts">
  // Une molette d'une tranche (bouton_rond() des maquettes) : sa couronne, son nom, sa valeur, sur une demi-largeur.
  // Les gestes d'une cellule, comme composants/grille/Molette.svelte, dont elle est recopiée : ses mesures sont plus
  // serrées, et sa valeur peut se dire autrement que le registre (« C » pour un panoramique au centre).
  import { ecrire, FINE, reglage, type IdReglage } from '../../../../../gen/registre';
  import { Couronne, Saisie, type Changer } from '../../../../composants/grille';
  import { Manette } from '../../../../composants/manette.svelte';
  import { versNorme } from '../../../../etendue';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    nom: string;
    /** Ce que lit un lecteur d'écran. */
    etiquette: string;
    /** À la place de la valeur écrite par le registre. */
    texte?: string | undefined;
    centre?: boolean;
    eteinte?: boolean;
    dit?: string | undefined;
  }
  let { id, valeur, changer, nom, etiquette, texte, centre = false, eteinte = false, dit }: Props = $props();

  const r = $derived(reglage(id));
  const ecrit = $derived(ecrire(r, valeur));
  const manette = new Manette(() => ({ id, valeur, changer, nom: etiquette }));
  let corps: HTMLElement | undefined = $state();
</script>

<div class="rond" data-reglage={id} title={dit} {...manette.focus}>
  <div class="corps" bind:this={corps} {...manette.attributs} {...manette.evenements}>
    <Couronne place={versNorme(r, valeur)} taille={36} {centre} {eteinte} tenue={manette.prise} />
    <span class="nom">{nom}</span>
    <span class={['valeur', { eteinte }]}>
      {texte ?? `${ecrit.texte}${ecrit.unite === '' ? '' : FINE + ecrit.unite}`}
    </span>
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
  .rond {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    touch-action: none;
  }
  .corps {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    border-radius: 8px;
    cursor: pointer;
  }
  .corps:focus-visible {
    outline: none;
  }
  .nom,
  .valeur {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 10.5px;
  }
  .nom {
    line-height: 13px;
    font-weight: 600;
    color: var(--second);
  }
  .valeur {
    line-height: 12px;
    font-weight: 550;
    color: var(--legende);
  }
  .valeur.eteinte {
    color: var(--discret);
  }
  .saisie {
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: -4px;
    height: 20px;
  }
</style>
