<script lang="ts">
  // Un réglage qui se lit dans la barre (le tempo, le swing) : rien n'en dit les bornes ni la jauge, mais
  // il a tous les gestes d'une cellule : glisser, flèches, double clic pour taper.
  import type { Snippet } from 'svelte';

  import type { IdReglage } from '../../gen/registre';
  import type { Changer } from '../composants';
  import { Manette } from '../composants/manette.svelte';
  import Saisie from '../composants/Saisie.svelte';

  interface Props {
    id: IdReglage;
    valeur: number;
    changer: Changer;
    children: Snippet;
  }
  let { id, valeur, changer, children }: Props = $props();

  const manette = new Manette(() => ({ id, valeur, changer }));
  let ici: HTMLElement | undefined = $state();
</script>

<span class="reglable" {...manette.focus}>
  <span class="valeur" bind:this={ici} {...manette.attributs} {...manette.evenements}>{@render children()}</span>
  {#if manette.ouverte}
    <span class="saisie">
      <Saisie
        r={manette.r}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) ici?.focus();
        }}
      />
    </span>
  {/if}
</span>

<style>
  .reglable {
    position: relative;
    touch-action: none;
    -webkit-app-region: no-drag;
  }
  .valeur {
    display: flex;
    align-items: baseline;
    gap: 6px;
    border-radius: 5px;
    cursor: ew-resize;
  }
  .saisie {
    position: absolute;
    left: -4px;
    top: 50%;
    width: max(100%, 74px);
    height: 25px;
    margin-top: -12.5px;
  }
</style>
