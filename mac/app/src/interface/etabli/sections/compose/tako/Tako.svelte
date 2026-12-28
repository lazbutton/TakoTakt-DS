<!--
  ASK TAKO (S434), planches Compose, ComposeIphone, ComposeDebout : quatre petits écrans à droite de la grille (debout,
  deux par rangée, dessous). On en touche un : elle le fait, et son dessin se joue une fois. Ce qui vient est en
  pointillé dans la grille, avec KEEP et BACK. Ce qui ne ferait rien est éteint.
-->
<script lang="ts">
  import { atelier } from '../../../../etat/atelier.svelte';
  import { ETABLI_TAKO as T } from '../../../../textes/etabli-tako';
  import { vibration } from '../../../bande/vibration.svelte';
  import { battement } from '../../../battement.svelte';
  import Brique from '../../../Brique.svelte';
  import type { Pose } from '../../../places';
  import { enAttente } from '../attente.svelte';
  import { laGrille } from '../notes/gestes.svelte';
  import { Demandes, DEMANDES, type Demande } from './demandes.svelte';
  import { dureeDe, pageDeLaDemande } from './pages';

  const { pose }: { pose: Pose } = $props();

  /** Ce qu'on laisse entre deux écrans, au moins, en points. */
  const ECART = 6;
  const demandes = new Demandes(atelier, laGrille, enAttente);
  /** Debout, la colonne devient un carré de deux sur deux : sa place est plus large que haute. */
  const enColonne = $derived(pose.largeur < pose.hauteur);
  const largeur = $derived(
    enColonne
      ? Math.min(pose.largeur, 2 * Math.floor(pose.hauteur / 4 - ECART / 2))
      : 2 * Math.floor((pose.largeur - 2 * ECART) / 4),
  );

  function demander(quoi: Demande): void {
    if (!demandes.demander(quoi)) return;
    vibration.coup();
    battement.tenir(dureeDe(quoi) + 0.2);
  }
</script>

<div
  class={['demandes', { colonne: enColonne }]}
  role="group"
  aria-label={T.demandes}
  style:width="{pose.largeur}px"
  style:height="{pose.hauteur}px"
>
  {#each DEMANDES as quoi (quoi)}
    {const possible = $derived(demandes.possibles.includes(quoi))}
    <button
      type="button"
      aria-label={T[quoi]}
      aria-disabled={!possible}
      data-demande={quoi}
      onclick={() => demander(quoi)}
    >
      <Brique
        id="tako.{quoi}"
        page={pageDeLaDemande(quoi, {
          projet: atelier.projet,
          tranche: atelier.piste,
          des: demandes.des,
          aAnnuler: atelier.aAnnuler,
          propose: enAttente.la,
          depuis: demandes.faites[quoi],
        })}
        {largeur}
        ou="petite"
        lueur={possible ? 1 : 0.4}
      />
    </button>
  {/each}
</div>

<style>
  .demandes {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: repeat(2, 1fr);
  }
  .colonne {
    grid-template-columns: 1fr;
    grid-template-rows: repeat(4, 1fr);
  }
  /* Le bouton prend toute sa part de la place, l'écart compris : sur l'iPhone, 44 points de haut. */
  button {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 0;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  button :global(canvas) {
    pointer-events: none;
  }
</style>
