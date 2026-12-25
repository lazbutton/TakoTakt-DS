<script lang="ts">
  // Une rangée de Sculpter (rangee() et rangee_basse() des maquettes) : son nom, son écran, ses huit réglages. Sur la
  // BCR32, ce sera une rangée de molettes : huit places, toujours, dont certaines vides (null).
  //
  // Avec « suite », elle a une seconde face : un bouton sous son nom montre les réglages qui ne tiennent pas dans ses huit
  // places. La page dit lesquels et garde la face.
  //
  // Avec « source », le nom de la rangée se glisse sur un réglage pour l'y lier (un LFO, une enveloppe).
  import type { Snippet } from 'svelte';

  import { Voyant } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { SCULPTER } from '../../../../textes/sculpter';
  import Ecran from './Ecran.svelte';
  import Reglage from './Reglage.svelte';
  import type { ReglageDeRangee, SecondeFace } from './reglages';
  import Source from './Source.svelte';

  interface Props {
    nom: string;
    note: string;
    reglages?: readonly ReglageDeRangee[];
    /** À la place des réglages : huit éléments à soi (les macros). */
    children?: Snippet;
    /** Ce qu'elle montre ; il reçoit sa largeur et sa hauteur. Sans lui, la rangée est basse. */
    ecran?: Snippet<[number, number]>;
    /** La largeur de l'écran, celle du nom, celle d'un réglage. */
    large?: number;
    tete?: number;
    cellule?: number;
    /** Le voyant ; avec « basculer », c'est un bouton. */
    allume?: boolean;
    basculer?: (() => void) | undefined;
    source?: string | undefined;
    suite?: SecondeFace | undefined;
  }
  let {
    nom,
    note,
    reglages = [],
    children,
    ecran,
    large = 264,
    tete = 104,
    cellule,
    allume = true,
    basculer,
    source,
    suite,
  }: Props = $props();

  const HUIT = 8;
  /** Sous cette hauteur, le nom centré et « ⋯ n de plus » au bas de sa colonne se montent dessus. */
  const SERREE = 85;
  let haut = $state(0);
  const serree = $derived(haut > 0 && haut < SERREE && (suite?.cachees ?? 0) > 0);
  const places = $derived(Array.from({ length: Math.max(HUIT, reglages.length) }, (_, i) => reglages[i] ?? null));
</script>

<div
  class={['rangee', { basse: ecran === undefined, serree }]}
  bind:offsetHeight={haut}
  role="group"
  aria-label={nom}
  style:--large="{cellule ?? (ecran === undefined ? 152 : 120)}px"
>
  <div class="tete" style:width="{tete}px">
    <span class="titre">
      {#if basculer}
        <button
          type="button"
          class="voyant"
          aria-label={SCULPTER.rangee.allumer(nom)}
          aria-pressed={allume}
          onclick={basculer}
        >
          <Voyant {allume} taille={9} />
        </button>
      {:else}<Voyant {allume} taille={9} />{/if}
      {#if source === undefined}<span class="nom">{nom}</span>{:else}<Source {source} nu>
          <span class="nom">{nom}</span>
        </Source>{/if}
    </span>
    <span class="note">{note}</span>
  </div>
  {#if ecran}<Ecran largeur={large} children={ecran} />{/if}
  <div class="reglages">
    {#if children}{@render children()}{:else}
      <!-- La piste est dans la clé : en changer finit le geste en cours au lieu de le porter sur l'autre. -->
      {#each places as p, i (`${atelier.piste} ${i} ${p?.id ?? ''} ${p?.rang ?? 0}`)}
        {#if p}<Reglage {...p} rangee={nom} />{:else}<span class="vide"></span>{/if}
      {/each}
    {/if}
  </div>
  {#if suite && suite.cachees > 0}
    <button
      type="button"
      class="suite"
      aria-label={(suite.ouverte ? SCULPTER.rangee.revenir : SCULPTER.rangee.ouvrir)(suite.nom ?? nom)}
      aria-pressed={suite.ouverte}
      onclick={suite.basculer}
    >
      {suite.ouverte ? SCULPTER.rangee.retour : SCULPTER.rangee.plus(suite.cachees)}
    </button>
  {/if}
</div>

<style>
  .rangee {
    position: relative;
    flex: 1 1 128px;
    max-height: 128px;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 12px;
    background: var(--panneau);
  }
  .basse {
    flex: 0 0 auto;
    padding: 7px 12px;
  }
  .tete {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .basse .tete {
    gap: 3px;
  }
  .titre {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .nom {
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
    color: var(--blanc);
  }
  .note {
    font-size: 11px;
    line-height: 14px;
    font-weight: 500;
    color: var(--legende);
  }
  /* Le voyant est petit, sa cible non. */
  .voyant {
    margin: -8px;
    padding: 8px;
    border-radius: 9px;
  }
  .voyant:hover {
    background: var(--releve);
  }
  .reglages {
    flex: 1;
    min-width: 0;
    display: flex;
    justify-content: space-between;
  }
  .vide {
    flex: 0 1 var(--large);
    min-width: 0;
  }
  /* Dans le bas de la colonne du nom, hors du flux : le nom ne bouge pas, qu'il y ait une suite ou non. */
  .suite {
    position: absolute;
    left: 8px;
    bottom: 6px;
    height: 18px;
    padding: 0 6px;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 640;
    white-space: nowrap;
    color: var(--legende);
  }
  .suite:hover {
    background: var(--releve);
    color: var(--texte);
  }
  .suite[aria-pressed='true'] {
    background: var(--releve);
    color: var(--blanc);
  }
  /* Une rangée serrée : le nom monte, la note tient sur une ligne, « ⋯ n de plus » reste au bas. */
  .serree .tete {
    align-self: flex-start;
    gap: 2px;
  }
  .serree .note {
    font-size: 10px;
    line-height: 13px;
  }
  /* Une grande fenêtre : les écrans grandissent. */
  @media (min-height: 960px) {
    .rangee:not(.basse) {
      max-height: 184px;
    }
  }
  @media (max-height: 820px) {
    .rangee {
      padding-block: 8px;
    }
    .basse {
      padding-block: 2px;
    }
    .suite {
      bottom: 2px;
    }
  }
</style>
