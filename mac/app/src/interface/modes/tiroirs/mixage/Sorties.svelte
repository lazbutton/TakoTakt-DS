<script lang="ts">
  // Au bout des pistes : un filet, les deux retours et le général, dans le tiroir et dans la bande.
  import Bus from './Bus.svelte';

  interface Props {
    large: boolean;
    /** La course des faders du tiroir et les lignes de leur chaîne ; la bande les calcule de la hauteur. */
    course?: number | undefined;
    lignes?: number | undefined;
    retour: number;
    /** Dans la bande : leur hauteur. */
    hauteur?: number | undefined;
  }
  let { large, course, lignes, retour, hauteur }: Props = $props();
</script>

<span class="filet"></span>
<Bus tranche={5} {large} {course} {lignes} {hauteur} largeur={retour} />
<Bus tranche={6} {large} {course} {lignes} {hauteur} largeur={retour} />
<Bus tranche={7} {large} {course} {lignes} {hauteur} />

<style>
  .filet {
    width: 1px;
    flex: none;
    margin: 6px 0;
    background: var(--filet);
  }
</style>
