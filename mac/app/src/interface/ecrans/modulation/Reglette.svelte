<script lang="ts">
  // Un réglage sur une ligne : ce qu'un module du registre a de plus que les cellules de la maquette (la phase
  // d'un LFO, un réglage ajouté demain). Les mêmes gestes qu'une cellule.
  import { ecrire, reglage, versNorme, type IdReglage } from '../../../gen/registre';
  import { Jauge, Menu, Saisie, type Changer } from '../../composants';
  import { Manette } from '../../composants/manette.svelte';
  import { TEXTES_COMPOSANTS } from '../../textes/composants';

  let { id, valeur, changer }: { id: IdReglage; valeur: number; changer: Changer } = $props();

  const r = $derived(reglage(id));
  const ecrit = $derived(ecrire(r, valeur));
  const manette = new Manette(() => ({ id, valeur, changer }));
  let ligne: HTMLElement | undefined = $state();

  function fermer(rendre: boolean): void {
    manette.ouverte = false;
    if (rendre) ligne?.focus();
  }
</script>

<div class="reglette" data-reglage={id} {...manette.focus}>
  <div bind:this={ligne} class={['corps', { tenue: manette.prise }]} {...manette.attributs} {...manette.evenements}>
    <span class="legende">{r.nom}</span>
    <span class="valeur">{ecrit.texte}<span class="unite">{ecrit.unite}</span></span>
    <span class="jauge">
      <Jauge place={versNorme(r, valeur)} centre={r.centre === null ? undefined : versNorme(r, r.centre)} />
    </span>
  </div>
  {#if manette.ouverte && ligne}
    {#if r.genre === 'choix'}
      <Menu
        etiquette={TEXTES_COMPOSANTS.cellule.choisir(r.nomLong)}
        options={r.choix}
        choisi={Math.round(valeur)}
        ancre={ligne}
        choisir={manette.poser}
        {fermer}
      />
    {:else}
      <span class="saisie"><Saisie {r} {valeur} poser={manette.poser} {fermer} /></span>
    {/if}
  {/if}
</div>

<style>
  .reglette {
    position: relative;
    display: flex;
    touch-action: none;
  }
  .corps {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 20px;
    padding: 0 9px;
    border-radius: 6px;
    white-space: nowrap;
    cursor: pointer;
  }
  .corps:hover {
    background: color-mix(in srgb, var(--releve) 50%, transparent);
  }
  .corps.tenue {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .corps.tenue:focus-visible {
    outline: none;
  }
  .legende {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .valeur {
    font-size: 12px;
    font-weight: 620;
    color: var(--texte);
  }
  .unite {
    margin-left: 2px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .jauge {
    width: 44px;
  }
  .saisie {
    position: absolute;
    left: 9px;
    top: 0;
    width: 70px;
    height: 20px;
  }
</style>
