<script lang="ts">
  // Une ligne de la table des fils : qui, fait bouger quoi, de combien. La quantité se glisse ou se tape sur la
  // ligne ; son nom ouvre les réglages du fil ; Suppr le retire.
  import { nouveauGeste, Saisie } from '../../../../../../composants/grille';
  import { Manette } from '../../../../../../composants/manette.svelte';
  import { reglage } from '../../../../../../../gen/registre';
  import { valeurParmi, type Fil } from '../../../../../../../modele';
  import { retirerFil } from '../../../../../../ecrans/modulation/fils';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { magasin } from '../../../../../../etat/magasin.svelte';
  import { MOUVEMENT as T } from '../../../../../../textes/sculpter-mouvement';
  import { combien, nomDeSource } from '../../noms';
  import { barre, cibleCourte } from './mouvement';

  interface Props {
    rang: number;
    fil: Fil;
    choisie: boolean;
    ouvrir: () => void;
  }
  let { rang, fil, choisie, ouvrir }: Props = $props();

  const tranche = $derived(atelier.piste);
  const qui = $derived(nomDeSource(fil.source));
  const quoi = $derived(cibleCourte(fil.cible));
  const quantite = $derived(valeurParmi(fil.reglages, reglage('fil.quantite')));
  const b = $derived(barre(quantite));
  const changer = (v: number, geste: number): void => atelier.regler({ tranche, rang, id: 'fil.quantite' }, v, geste);
  const manette = new Manette(() => ({
    id: 'fil.quantite',
    valeur: quantite,
    changer,
    nom: T.fils.quantite(qui, quoi),
    pixels: 160,
  }));
  let corps: HTMLElement | undefined = $state();

  function touche(e: KeyboardEvent): void {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    e.preventDefault();
    retirerFil(atelier, magasin, tranche, rang, nouveauGeste());
  }
</script>

<tr class={{ choisie }} data-fil={rang}>
  <th scope="row">
    <button type="button" class="qui" aria-label={T.fils.ligne(qui, quoi)} onclick={ouvrir} onkeydown={touche}>
      {qui}
    </button>
  </th>
  <td class="quoi">
    <button type="button" tabindex="-1" aria-hidden="true" title={quoi} onclick={ouvrir}>{quoi}</button>
  </td>
  <td class="combien">
    <div class="combien-corps" {...manette.focus}>
      <div
        class={['valeur', { tient: manette.prise }]}
        bind:this={corps}
        {...manette.attributs}
        {...manette.evenements}
      >
        <span class="barre">
          <span class="part" style:left="{b.gauche * 100}%" style:width="{b.largeur * 100}%"></span>
        </span>
        <span class="texte">{combien(fil)}</span>
      </div>
      {#if manette.ouverte}
        <div class="saisie">
          <Saisie
            r={reglage('fil.quantite')}
            valeur={quantite}
            poser={manette.poser}
            fermer={(rendre) => {
              manette.ouverte = false;
              if (rendre) corps?.focus();
            }}
          />
        </div>
      {/if}
    </div>
  </td>
</tr>

<style>
  th,
  td {
    height: 40px;
    padding: 0 10px;
    box-sizing: border-box;
    border-bottom: 1px solid var(--filet);
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (max-width: 1300px) {
    th,
    td {
      padding-inline: 6px;
    }
    .valeur {
      gap: 5px;
    }
  }
  .choisie th,
  .choisie td {
    background: color-mix(in srgb, var(--citron) 10%, var(--facade));
  }
  button {
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .qui {
    font-size: 13px;
    font-weight: 680;
    color: var(--citron);
  }
  .quoi button {
    font-size: 13px;
    font-weight: 560;
    color: var(--texte);
  }
  .combien {
    position: relative;
    overflow: visible;
  }
  .combien-corps {
    position: relative;
  }
  .valeur {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 9px;
    cursor: ew-resize;
    border-radius: 6px;
    touch-action: none;
  }
  .tient {
    box-shadow: 0 0 0 1.5px var(--blanc);
  }
  .barre {
    position: relative;
    flex: 0 1 58px;
    min-width: 20px;
    height: 4px;
    border-radius: 2px;
    background: var(--creux);
  }
  .part {
    position: absolute;
    top: 0;
    height: 4px;
    border-radius: 2px;
    background: var(--citron);
  }
  .texte {
    min-width: 46px;
    font-size: 12.5px;
    font-weight: 650;
    text-align: right;
    color: var(--blanc);
  }
  .saisie {
    position: absolute;
    right: 0;
    top: -2px;
    width: 70px;
    height: 22px;
    z-index: 2;
  }
</style>
