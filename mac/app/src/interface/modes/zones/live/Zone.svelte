<script lang="ts">
  // Le live, à la place du panneau du son : « En ce moment » et le panneau du live de Jouer (lieux/jouer/, importés).
  // Trop basse pour la carte de Jouer, la zone prend la courte de Jouer complet, et pose dessous « quand part une
  // scène lancée ». La course des faders prend la hauteur qui reste. Le mode d'emploi : LISEZMOI.md.
  import { auMorceau } from '../../../../modele';
  import { Segments } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import EnCeMoment from '../../../lieux/jouer-complet/EnCeMoment.svelte';
  import Moment from '../../../lieux/jouer/Moment.svelte';
  import PanneauLive from '../../../lieux/jouer/PanneauLive.svelte';
  import { JOUER } from '../../../textes/jouer';
  import { ECART, placer } from './place';

  const DEPART = auMorceau('morceau.depart');
  const zone = $derived(modes.taille.zones.live);
  const p = $derived(placer(zone.hauteur));
</script>

<div class="live" style:gap="{ECART}px">
  {#if p.courte}
    <div class="moment"><EnCeMoment /></div>
    <Segments
      neutre
      etiquette={JOUER.moment.depart}
      noms={JOUER.moment.departs}
      corps={11}
      largeur={zone.largeur}
      choisi={atelier.valeur(DEPART)}
      choisir={(rang) => atelier.regler(DEPART, rang)}
    />
  {:else}
    <div class="moment"><Moment /></div>
  {/if}
  <PanneauLive hauteur={p.fader} />
</div>

<style>
  .live {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .moment {
    flex: none;
    display: flex;
    flex-direction: column;
  }
  /* Le choix du départ prend la largeur de la carte, plus large ici qu'à Jouer. */
  .moment :global([role='radiogroup']) {
    width: auto !important;
  }
  .moment :global([role='radiogroup'] button) {
    flex: 1 1 0;
  }
</style>
