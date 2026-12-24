<script lang="ts">
  // Mixer (mixer() des maquettes ; grille/Mixer) : à gauche les huit tranches, à droite le live et la sortie. Comme à
  // Jouer, lire y lit le morceau : la courbe de la sortie se trace le long de lui. Le mode d'emploi : LISEZMOI.md.
  import { NOMBRES } from '../../../gen/registre';
  import { Carte } from '../../composants/grille';
  import { atelier } from '../../etat/atelier.svelte';
  import { regarder } from '../../etat/regarder.svelte';
  import { MIXER } from '../../textes/mixer';
  import PanneauLive from '../jouer/PanneauLive.svelte';
  import { Cretes } from './mesures.svelte';
  import { faderDuLive, largeurDroite, placerLaTranche } from './place';
  import Sortie from './Sortie.svelte';
  import Tranche from './Tranche.svelte';

  $effect(() => atelier.menerLeMorceau());
  // Les spectres ne sont mesurés que tant que ce lieu est montré.
  regarder(() => ({ spectres: true }));

  const cretes = new Cretes();
  $effect(() => cretes.ecouter());

  const TOUTES = Array.from({ length: NOMBRES.pistes_ds + 3 }, (_, t) => t);

  // La place à 1440 × 900 ; tout se mesure sur elle.
  let largeur = $state(1408);
  let hauteur = $state(818);
  /** Les tranches : la carte les garde à 12 de ses bords. */
  const place = $derived(placerLaTranche(hauteur - 24));
</script>

<div class="mixer" bind:clientWidth={largeur} bind:clientHeight={hauteur}>
  <Carte souple marge="12px">
    <div class="tranches" role="group" aria-label={MIXER.tranches}>
      {#each TOUTES as t (t)}
        <Tranche tranche={t} {place} cretes={cretes.de(t)} />
      {/each}
    </div>
  </Carte>
  <div class="droite" style:width="{largeurDroite(largeur)}px">
    <PanneauLive hauteur={faderDuLive(hauteur)} />
    <Sortie />
  </div>
</div>

<style>
  .mixer {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
  .tranches {
    height: 100%;
    display: flex;
    gap: 8px;
  }
  .droite {
    flex: none;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  @media (max-width: 1320px) {
    .tranches {
      gap: 6px;
    }
  }
</style>
