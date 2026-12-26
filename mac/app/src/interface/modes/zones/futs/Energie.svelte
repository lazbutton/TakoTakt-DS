<script lang="ts">
  // Une réglette d'énergie, de −50 à 50 : au milieu, comme c'est écrit. La souris s'y arrête, un double-clic y revient ; un
  // point citron dit où l'énergie est vraiment quand la scène ou la main s'y ajoute. Celle de la piste (la tête d'un kit) et
  // celle d'une scène (zones/scenes-futs) sont la même.
  import { ENERGIE_MAX } from '../../../../modele';
  import { enTeinte, Glissiere } from '../../../composants/grille';
  import { FUTS_ENERGIE as T } from '../../../textes/futs-energie';

  interface Props {
    id: 'motif.energie' | 'scene.energie';
    valeur: number;
    changer: (v: number, geste?: number) => void;
    largeur: number;
    etiquette: string;
    /** Celle qu'on entend, si ce n'est pas elle. */
    entendue?: number | undefined;
  }
  let { id, valeur, changer, largeur, etiquette, entendue }: Props = $props();

  /** À moins de tant du milieu, la souris s'y arrête. */
  const AIMANT = 3;
  let souris = false;
</script>

<div
  class="course"
  role="presentation"
  style={enTeinte(valeur === 0 ? 'discret' : 'citron')}
  onpointerdowncapture={() => (souris = true)}
  onpointerupcapture={() => (souris = false)}
  onkeydowncapture={() => (souris = false)}
  ondblclickcapture={(e) => {
    e.stopPropagation();
    changer(0);
  }}
>
  <Glissiere
    {id}
    {valeur}
    changer={(v, geste) => changer(souris && Math.abs(v) < AIMANT ? 0 : Math.round(v), geste)}
    {largeur}
    hauteur={24}
    centre
    {etiquette}
    detail={valeur === 0 ? T.ecrit : undefined}
  />
  {#if entendue !== undefined && entendue !== valeur}
    <span class="ailleurs" style:left="calc({entendue + ENERGIE_MAX}% - 3px)" title={T.ailleurs(entendue)}></span>
  {/if}
</div>

<style>
  .course {
    position: relative;
    touch-action: none;
  }
  /* Le milieu de sa course, là où elle s'arrête. */
  .course::before {
    content: '';
    position: absolute;
    left: calc(50% - 0.5px);
    top: calc(50% - 6px);
    width: 1px;
    height: 12px;
    background: var(--legende);
  }
  .ailleurs {
    position: absolute;
    top: calc(50% + 7px);
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--citron);
  }
</style>
