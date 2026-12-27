<script lang="ts">
  // Un fil de la piste, dans « Ce qui bouge » : la source (à glisser sur un autre réglage), ce qu'elle mène, de
  // combien. Glisser la quantité la dose, comme une cellule ; Option-clic, Suppr ou la croix retirent le fil.
  import { reglage } from '../../../../../gen/registre';
  import type { Fil } from '../../../../../modele';
  import { Icone, nouveauGeste, Saisie } from '../../../../composants/grille';
  import { Manette } from '../../../../composants/manette.svelte';
  import { quantiteDe, retirerFil } from '../../../../ecrans/modulation/fils';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { magasin } from '../../../../etat/magasin.svelte';
  import { SCULPTER } from '../../../../textes/sculpter';
  import { sculpter } from './etat.svelte';
  import { combien, nomDeCible, nomDeSource } from './noms';
  import Source from './Source.svelte';

  let { fil, rang, tranche }: { fil: Fil; rang: number; tranche: number } = $props();

  const T = SCULPTER.bouge;
  const qui = $derived(nomDeSource(fil.source));
  const quoi = $derived(nomDeCible(fil.cible));
  const quantite = $derived(quantiteDe(atelier, tranche, rang));
  const manette = new Manette(() => ({
    id: 'fil.quantite',
    valeur: quantite,
    changer: (v, geste) => atelier.regler({ tranche, rang, id: 'fil.quantite' }, v, geste),
    nom: T.fil(qui, quoi),
  }));
  let dose: HTMLElement | undefined = $state();

  const retirer = (): void => retirerFil(atelier, magasin, tranche, rang, nouveauGeste());

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.altKey && e.button === 0) {
      e.preventDefault();
      retirer();
    } else manette.evenements.onpointerdown(e);
  }
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) retirer();
    } else manette.evenements.onkeydown(e);
  }
</script>

<div
  class={['puce', { tenue: manette.prise }]}
  role="group"
  aria-label={T.fil(qui, quoi)}
  data-fil={rang}
  onpointerenter={() => {
    if (sculpter.enMain === null) sculpter.vise = fil.cible;
  }}
  onpointerleave={() => {
    if (sculpter.enMain === null) sculpter.vise = null;
  }}
  {...manette.focus}
>
  <Source source={fil.source} nu><span class="qui">{qui}</span></Source>
  <!-- La flèche devient une croix au survol : elle retire le fil sans prendre de place ni cacher sa dose. -->
  <button type="button" class="croix" aria-label={T.retirer(qui, quoi)} title={T.retirer(qui, quoi)} onclick={retirer}>
    <span class="fleche"><Icone nom="fleche" taille={12} /></span>
    <span class="retirer"><Icone nom="croix" taille={12} /></span>
  </button>
  <span
    class="dose"
    bind:this={dose}
    {...manette.attributs}
    {...manette.evenements}
    onpointerdown={appuyer}
    onkeydown={touche}
  >
    <span class="quoi">{quoi}</span>
    <span class="combien">{combien(fil)}</span>
  </span>
  {#if manette.ouverte}
    <span class="saisie">
      <Saisie
        r={reglage('fil.quantite')}
        valeur={quantite}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) dose?.focus();
        }}
      />
    </span>
  {/if}
</div>

<style>
  .puce {
    position: relative;
    flex: none;
    height: 30px;
    box-sizing: border-box;
    padding: 0 11px;
    border-radius: 9px;
    display: flex;
    align-items: center;
    gap: 7px;
    background: var(--panneau);
    font-size: 12px;
    white-space: nowrap;
    touch-action: none;
  }
  .puce:hover,
  .tenue {
    background: var(--releve);
  }
  .tenue {
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .qui {
    font-size: 12px;
    font-weight: 650;
    color: var(--citron);
  }
  .dose {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: ew-resize;
  }
  .dose:focus-visible {
    outline: none;
  }
  .quoi {
    font-weight: 620;
    color: var(--blanc);
  }
  .combien {
    font-weight: 550;
    color: var(--legende);
  }
  .croix {
    margin: 0 -7px;
    width: 26px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--legende);
  }
  .retirer,
  .puce:hover .fleche,
  .croix:focus-visible .fleche {
    display: none;
  }
  .puce:hover .retirer,
  .croix:focus-visible .retirer {
    display: block;
  }
  .croix:hover {
    color: var(--rouge);
  }
  .saisie {
    position: absolute;
    right: 5px;
    top: 4px;
    width: 64px;
    height: 22px;
  }
</style>
