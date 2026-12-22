<script lang="ts">
  // Les mesures d'une scène, dans le coin de son pad : « 3/16 » quand elle joue, « 16 » sinon. Se glisse, se
  // tape, comme le tempo de la barre.
  import type { Changer } from '../../composants';
  import { Manette } from '../../composants/manette.svelte';
  import Saisie from '../../composants/Saisie.svelte';

  interface Props {
    nom: string;
    valeur: number;
    /** La mesure où l'on en est ; 0 : elle ne joue pas. */
    ici: number;
    changer: Changer;
  }
  let { nom, valeur, ici, changer }: Props = $props();

  const manette = new Manette(() => ({ id: 'scene.cycle', valeur, changer, nom }));
  let element: HTMLElement | undefined = $state();
</script>

<span class="mesures" {...manette.focus}>
  <span class={['valeur', { joue: ici > 0 }]} bind:this={element} {...manette.attributs} {...manette.evenements}>
    {ici > 0 ? `${ici}/${valeur}` : valeur}
  </span>
  {#if manette.ouverte}
    <span class="saisie">
      <Saisie
        r={manette.r}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) element?.focus();
        }}
      />
    </span>
  {/if}
</span>

<style>
  .mesures {
    position: relative;
    pointer-events: auto;
    touch-action: none;
    font-size: 12px;
  }
  .valeur {
    position: relative;
    border-radius: 4px;
    font-weight: 550;
    white-space: nowrap;
    color: var(--legende);
    cursor: ew-resize;
  }
  .valeur::after {
    content: '';
    position: absolute;
    inset: -7px -9px -4px;
  }
  .valeur:hover,
  .joue {
    color: var(--texte);
  }
  .saisie {
    position: absolute;
    right: -6px;
    top: 50%;
    width: 74px;
    height: 22px;
    margin-top: -11px;
  }
</style>
