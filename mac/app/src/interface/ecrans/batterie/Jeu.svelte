<script lang="ts">
  // Comment le fût se joue : ce qu'il étouffe, sa note, ce que la vélocité pousse, coupé ou non, et les
  // scènes qui le jouent.
  import { NOMBRES, type IdReglage } from '../../../gen/registre';
  import { auMorceau } from '../../../modele';
  import { atelier } from '../../etat/atelier.svelte';
  import { BATTERIE_TEXTES } from '../../textes/batterie';
  import { nomDuFut } from './fut';
  import Reglette from './Reglette.svelte';

  let { fut }: { fut: number } = $props();

  const T = BATTERIE_TEXTES.jeu;
  const scenes = $derived(
    Array.from({ length: Math.min(atelier.valeur(auMorceau('morceau.nb_scenes')), NOMBRES.scenes) }, (_, s) => ({
      s,
      adresse: auMorceau(`scene.fut${fut + 1}` as IdReglage, s),
    })),
  );
</script>

<Reglette {fut} ids={['fut.groupe', 'fut.note', 'fut_couleur.velocite', 'fut_jeu.muet']} />
<div class="scenes" role="group" aria-label={T.scenes}>
  <span>{T.scenes}</span>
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
</div>

<style>
  .scenes {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 0 4px 6px 9px;
    min-width: 0;
  }
  span {
    margin-right: 4px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  button {
    flex: 1 1 0;
    min-width: 0;
    height: 24px;
    border-radius: 5px;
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
