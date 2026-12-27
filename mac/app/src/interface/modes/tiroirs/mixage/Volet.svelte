<script lang="ts">
  // Ce que déplie le nom d'un retour ou du général : un volet à gauche de sa tranche, par-dessus ses voisines, le même
  // dans le tiroir et dans la bande. Il reste dans le mixage à toutes les tailles, et ouvert pendant qu'on règle autre
  // chose : on y lit l'intensité en menant les faders. Son nom, sa croix ou Échap le ferment (Sorties.svelte).
  import type { Snippet } from 'svelte';

  import { BoutonNu, Cap } from '../../../composants/grille';
  import { COMPO_SORTIES } from '../../../textes/compo-sorties';

  interface Props {
    /** L'identifiant que nomme le bouton qui l'ouvre. */
    id: string;
    nom: string;
    titre: string;
    /** À droite du titre. */
    mot?: string;
    largeur: number;
    fermer: () => void;
    children: Snippet;
  }
  let { id, nom, titre, mot, largeur, fermer, children }: Props = $props();
</script>

<div {id} class="volet" role="group" aria-label={COMPO_SORTIES.volet(nom)} data-volet style:width="{largeur}px">
  <div class="tete">
    <Cap>{titre}</Cap>
    <span class="mot">{mot ?? ''}</span>
    <BoutonNu icone="croix" etiquette={COMPO_SORTIES.fermer} cote={22} taille={13} onclick={fermer} />
  </div>
  {@render children()}
</div>

<style>
  .volet {
    position: absolute;
    z-index: 3;
    top: 0;
    right: calc(100% + 8px);
    max-height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 10px 12px 12px;
    border-radius: 12px;
    background: var(--survol);
    box-shadow:
      0 12px 34px color-mix(in srgb, var(--nuit) 65%, transparent),
      inset 0 0 0 1px var(--creux);
  }
  .tete {
    flex: none;
    height: 22px;
    margin-right: -5px;
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .mot {
    flex: 1;
    text-align: right;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
</style>
