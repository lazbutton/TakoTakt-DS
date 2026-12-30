<script lang="ts">
  // Une molette et ce qu'elle dit : son numéro, sa couronne, son nom, sa valeur (molette() des maquettes). Elle
  // porte un réglage du registre, et se règle comme une cellule : glisser, Maj pour finir, double clic ou Entrée
  // pour taper, Option-clic ou Suppr pour le défaut, les flèches, la molette de la souris quand on la tient.
  import { ecrire, FINE, reglage, type IdReglage } from '../../../gen/registre';
  import type { Changer } from '../gestes';
  import { Manette } from '../manette.svelte';
  import Saisie from '../Saisie.svelte';
  import Couronne from './Couronne.svelte';
  import { versNorme } from '../../etendue';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    /** Ce qu'on lit dessous ; sans lui, le nom du réglage. */
    nom?: string | undefined;
    /** Ce que lit un lecteur d'écran, si ce n'est pas « nom ». */
    etiquette?: string | undefined;
    /** Son rang, en haut à gauche (les huit macros). */
    numero?: number | undefined;
    taille?: number;
    largeur?: number;
    centre?: boolean;
    eteinte?: boolean;
    mod?: number | undefined;
    /** Un contrôleur la tient : elle se montre tenue sans avoir le focus. */
    tenue?: boolean;
    prendre?: (() => void) | undefined;
    /** Ce qu'on lit à la place de la valeur : le résultat d'un écart (« F1 », « 330 ms »). */
    dit?: string | undefined;
  }
  let {
    id,
    valeur,
    changer,
    nom,
    etiquette,
    numero,
    taille = 44,
    largeur = 82,
    centre = false,
    eteinte = false,
    mod,
    tenue = false,
    prendre,
    dit,
  }: Props = $props();

  const r = $derived(reglage(id));
  const ecrit = $derived(ecrire(r, valeur));
  const manette = new Manette(() => ({ id, valeur, changer, prendre, nom: etiquette ?? nom, detail: dit }));
  const tient = $derived(tenue || manette.prise);
  let corps: HTMLElement | undefined = $state();
</script>

<div class="molette" data-reglage={id} style:width="{largeur}px" {...manette.focus}>
  <div class={['corps', { tient }]} bind:this={corps} {...manette.attributs} {...manette.evenements}>
    {#if numero !== undefined}<span class="numero">{numero}</span>{/if}
    <Couronne place={versNorme(r, valeur)} {taille} {centre} {eteinte} {mod} tenue={tient} />
    <span class="nom">{nom ?? r.nom}</span>
    <span class={['valeur', { eteinte }]}>
      {dit ?? (ecrit.unite === '' ? ecrit.texte : `${ecrit.texte}${FINE}${ecrit.unite}`)}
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
  .molette {
    position: relative;
    flex: none;
    min-width: 0;
    touch-action: none;
  }
  .corps {
    position: relative;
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
  .numero {
    position: absolute;
    left: 0;
    top: -2px;
    font-size: 10px;
    font-weight: 650;
    color: var(--discret);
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
  .tient .nom {
    color: var(--texte);
  }
  .valeur {
    font-weight: 550;
    color: var(--legende);
  }
  .valeur.eteinte {
    color: var(--discret);
  }
  .saisie {
    position: absolute;
    left: 6px;
    right: 6px;
    bottom: -5px;
    height: 22px;
  }
</style>
