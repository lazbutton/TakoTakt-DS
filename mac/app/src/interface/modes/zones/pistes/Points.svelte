<script lang="ts">
  // Le bouton « ··· » (S214) : sur la piste choisie, à sa place comme dans sa tranche, et sur la scène qui joue ou
  // qu'on survole. Il ouvre le même menu que le clic droit, qui reste. Sa taille ne dépend pas de la ligne où il est
  // posé : là où elle est plus basse que lui, il déborde sans la pousser (« marge » négative chez l'appelant).
  import { SIMPLE_BANDE as T } from '../../../textes/simple-bande';

  interface Props {
    etiquette: string;
    /** La ligne d'aide de cet élément (textes/simple-bande.ts, AIDE). */
    aide: 'bande-menu' | 'bande-scene';
    /** Son menu est ouvert. */
    ouvert?: boolean;
    /** « dialog » pour le menu d'une piste, « listbox » pour celui d'une scène. */
    popup?: 'dialog' | 'listbox';
    onclick: (e: MouseEvent) => void;
  }
  let { etiquette, aide, ouvert = false, popup = 'dialog', onclick }: Props = $props();
</script>

<button
  type="button"
  class="points"
  aria-label={etiquette}
  aria-haspopup={popup}
  aria-expanded={ouvert}
  data-aide={aide}
  {onclick}
>
  {T.points}
</button>

<style>
  .points {
    width: 22px;
    height: 16px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--bord);
    font-size: 12px;
    font-weight: 800;
    line-height: 1;
    color: var(--legende);
    pointer-events: auto;
  }
  .points:hover,
  .points:focus-visible,
  .points[aria-expanded='true'] {
    color: var(--blanc);
  }
</style>
