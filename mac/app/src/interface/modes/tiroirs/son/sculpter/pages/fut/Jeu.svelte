<script lang="ts">
  // Les scènes qui jouent ce fût, à la fin de la rangée de la couleur (seconde face). Comme à l'ancien écran Batterie
  // (ecrans/batterie/Jeu.svelte, recopié aux mesures de la nouvelle interface).
  import { type IdReglage } from '../../../../../../../gen/registre';
  import { auMorceau } from '../../../../../../../modele';
  import { nomDuFut } from '../../../../../../ecrans/batterie/fut';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { SCULPTER_FUT } from '../../../../../../textes/sculpter-fut';
  import { SCENES_A_L_ECRAN } from '../../../../../../etendue';

  let { fut }: { fut: number } = $props();

  const T = SCULPTER_FUT.scenes;
  const scenes = $derived(
    Array.from({ length: Math.min(atelier.valeur(auMorceau('morceau.nb_scenes')), SCENES_A_L_ECRAN) }, (_, s) => ({
      s,
      adresse: auMorceau(`scene.fut${fut + 1}` as IdReglage, s),
    })),
  );
</script>

<div class="scenes" role="group" aria-label={T.titre}>
  <span class="titre">{T.titre}</span>
  <span class="cases">
    {#each scenes as { s, adresse } (s)}
      <button
        type="button"
        aria-label={T.joueDans(nomDuFut(fut), T.scene(s + 1))}
        aria-pressed={atelier.valeur(adresse) !== 0}
        onclick={() => atelier.regler(adresse, atelier.valeur(adresse) === 0 ? 1 : 0)}
      >
        {s + 1}
      </button>
    {/each}
  </span>
</div>

<style>
  .scenes {
    flex: 1;
    /* Six cellules devant elles : dans la petite fenêtre, ce sont elles qui se serrent. */
    min-width: 250px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 9px 11px 10px;
  }
  .titre {
    font-size: 11px;
    line-height: 14px;
    font-weight: 520;
    color: var(--legende);
  }
  .cases {
    display: flex;
    gap: 4px;
  }
  button {
    flex: 1 1 0;
    min-width: 0;
    max-width: 44px;
    height: 32px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 620;
    color: var(--discret);
    background: var(--ecran);
  }
  button[aria-pressed='true'] {
    color: var(--blanc);
    background: color-mix(in srgb, var(--piste) 34%, var(--panneau));
  }
</style>
