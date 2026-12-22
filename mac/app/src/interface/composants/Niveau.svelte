<script lang="ts">
  // Un niveau en diodes, une rangée par voie : vert, citron, rouge. Les valeurs vont de 0 à 1 ; pour
  // des décibels, placeDb (courbes.ts) donne la place.
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import { dessinerNiveau } from './dessins';
  import Toile from './Toile.svelte';

  interface Props {
    valeurs: readonly number[];
    cretes?: readonly number[] | undefined;
    diodes?: number;
    /** La longueur d'une diode dans le sens du niveau, et sa largeur en travers. */
    longueur?: number;
    largeur?: number;
    ecart?: number;
    /** L'écart entre deux voies. */
    entre?: number;
    vertical?: boolean;
    /** Où commencent le citron et le rouge ; sans rien, à 80 %, et la dernière diode. */
    citron?: number;
    rouge?: number | undefined;
    rayon?: number;
    eteinte?: 'releve' | 'creux';
    /** Le nom de ce qu'on mesure ; sans lui, les lecteurs d'écran passent le dessin. */
    nom?: string | undefined;
  }
  let {
    valeurs,
    cretes,
    diodes = 14,
    longueur = 4,
    largeur = 5,
    ecart = 2,
    entre = 3,
    vertical = false,
    citron = 0.8,
    rouge,
    rayon = 1.5,
    eteinte = 'releve',
    nom,
  }: Props = $props();
  const long = $derived(diodes * (longueur + ecart) - ecart);
  const travers = $derived(valeurs.length * (largeur + entre) - entre);
</script>

<span style:width="{vertical ? travers : long}px" style:height="{vertical ? long : travers}px">
  <Toile
    dessin={dessinerNiveau}
    donnees={{
      valeurs,
      cretes,
      diodes,
      longueur,
      largeur,
      ecart,
      entre,
      vertical,
      citron,
      rouge: rouge ?? 1 - 1 / diodes,
      rayon,
      eteinte,
    }}
    etiquette={nom === undefined ? undefined : TEXTES_COMPOSANTS.niveau(nom)}
  />
</span>

<style>
  span {
    position: relative;
    display: block;
    flex: none;
  }
</style>
