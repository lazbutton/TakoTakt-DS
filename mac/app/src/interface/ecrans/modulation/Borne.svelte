<script lang="ts">
  // Une borne d'un fil (fil.minimum, fil.maximum) : un pourcentage de la course, montré dans l'unité du réglage
  // visé, et qu'on peut taper dans cette unité. Une hauteur, qui sort de sa cellule, se tape en pourcentage.
  import { ecrire, ecrireEnLigne, reglage, type Reglage } from '../../../gen/registre';
  import { Saisie, type Changer } from '../../composants';
  import { Manette } from '../../composants/manette.svelte';
  import Plaque from '../../composants/Plaque.svelte';
  import { borneDeValeur, valeurDeBorne } from './lois';

  interface Props {
    id: 'fil.minimum' | 'fil.maximum';
    /** En % de la course. */
    valeur: number;
    /** Le réglage visé. */
    but: Reglage;
    changer: Changer;
    premiere?: boolean;
  }
  let { id, valeur, but, changer, premiere = false }: Props = $props();

  const r = $derived(reglage(id));
  const hauteur = $derived(but.etendueMod !== null && but.etendueMod > 0);
  const vue = $derived(valeurDeBorne(but, valeur));
  const ecrit = $derived(hauteur ? ecrire(r, valeur) : ecrire(but, vue));
  const manette = new Manette(() => ({
    id,
    valeur,
    changer,
    detail: hauteur ? undefined : ecrireEnLigne(but, vue),
  }));
  let plaque: HTMLElement | undefined = $state();

  function fermer(rendre: boolean): void {
    manette.ouverte = false;
    if (rendre) plaque?.focus();
  }
</script>

<div class="borne" data-reglage={id} {...manette.focus}>
  <Plaque
    bind:element={plaque}
    legende={r.nom}
    texte={ecrit.texte}
    unite={ecrit.unite}
    place={valeur / 100}
    tenue={manette.prise}
    {premiere}
    {...manette.attributs}
    {...manette.evenements}
  />
  {#if manette.ouverte}
    <span class="saisie">
      {#if hauteur}
        <Saisie {r} {valeur} poser={manette.poser} {fermer} />
      {:else}
        <Saisie r={but} valeur={vue} poser={(v) => manette.poser(borneDeValeur(but, v))} {fermer} />
      {/if}
    </span>
  {/if}
</div>

<style>
  .borne {
    position: relative;
    flex: 1 1 18px;
    min-width: 0;
    display: flex;
    touch-action: none;
  }
  .saisie {
    position: absolute;
    left: 6px;
    right: 6px;
    top: 21px;
    height: 23px;
  }
</style>
