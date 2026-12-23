<script lang="ts">
  // Le bout du général, après son curseur : le coupe-continu, puis le limiteur. Ni l'un ni l'autre ne se déplace :
  // chacun s'allume et se coupe, sous la chaîne d'effets.
  import type { IdReglage } from '../../../gen/registre';
  import { Voyant } from '../../composants';
  import { atelier } from '../../etat/atelier.svelte';
  import { MIXAGE } from '../../textes/mixage';

  const GENERAL = 7;
  const BASCULES = [
    { id: 'general.continu', ...MIXAGE.bout.continu },
    { id: 'general.limiteur', ...MIXAGE.bout.limiteur },
  ] as const satisfies readonly { id: IdReglage; court: string; dit: string }[];
</script>

<div class="bout" role="group" aria-label={MIXAGE.bout.nom}>
  {#each BASCULES as { id, court, dit } (id)}
    {const allume = $derived(atelier.valeur({ tranche: GENERAL, rang: 0, id }) !== 0)}
    <button
      type="button"
      role="switch"
      aria-checked={allume}
      class={{ eteint: !allume }}
      title={dit}
      data-reglage={id}
      onclick={() => atelier.basculer(GENERAL, id)}
    >
      <Voyant {allume} taille={6} /><span>{court}</span>
    </button>
  {/each}
</div>

<style>
  .bout {
    flex: none;
    display: flex;
    flex-direction: column;
    padding-bottom: 5px;
  }
  button {
    height: 24px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 9px;
    text-align: left;
    border-radius: 5px;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 550;
    color: var(--texte);
  }
  button span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  button:hover {
    background: color-mix(in srgb, var(--releve) 50%, transparent);
  }
  button:focus-visible {
    outline-offset: -2px;
  }
  .eteint {
    color: var(--discret);
  }
  @media (max-height: 820px) {
    .bout {
      padding-bottom: 2px;
    }
    button {
      height: 18px;
      font-size: 11px;
    }
  }
  @media (max-width: 1320px) {
    button {
      gap: 5px;
      padding: 0 5px;
    }
  }
</style>
