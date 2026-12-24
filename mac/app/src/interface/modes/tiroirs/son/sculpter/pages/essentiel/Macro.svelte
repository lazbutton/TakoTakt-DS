<script lang="ts">
  // Une macro de la page L'essentiel : son numéro, son nom, sa valeur, et ce qu'elle fait bouger. Les gestes d'une
  // cellule. Pour la lier à un réglage, c'est « Lier » qui la donne.
  import { ecrire, reglage, versNorme } from '../../../../../../../gen/registre';
  import { Icone, Saisie } from '../../../../../../composants/grille';
  import { Manette } from '../../../../../../composants/manette.svelte';
  import { atelier } from '../../../../../../etat/atelier.svelte';
  import { SCULPTER } from '../../../../../../textes/sculpter';
  import { sculpter } from '../../etat.svelte';

  let { rang, nom, vers }: { rang: number; nom: string; vers: readonly string[] } = $props();

  const T = SCULPTER.essentiel.macros;
  const R = reglage('macro.valeur');
  const tranche = $derived(atelier.piste);
  const valeur = $derived(atelier.valeur({ tranche, rang, id: 'macro.valeur' }));
  const ecrit = $derived(ecrire(R, valeur));
  const liste = $derived(vers.length === 0 ? T.rien : vers.join(', '));
  const manette = new Manette(() => ({
    id: 'macro.valeur',
    valeur,
    changer: (v, geste) => atelier.regler({ tranche, rang, id: 'macro.valeur' }, v, geste),
    nom: T.macro(rang + 1, nom),
  }));
  let corps: HTMLElement | undefined = $state();
</script>

<div
  class={['macro', { tenu: manette.prise, sourd: sculpter.enMain !== null }]}
  data-reglage="macro.valeur"
  data-rang={rang}
  {...manette.focus}
>
  <div class="corps" bind:this={corps} title={T.vers(liste)} {...manette.attributs} {...manette.evenements}>
    <span class="tete"><span class="numero">{rang + 1}</span><span class="nom">{nom}</span></span>
    <span class="ligne"><span class="valeur">{ecrit.texte}</span><span class="unite">{ecrit.unite}</span></span>
    <span class="jauge"><span style:width="{versNorme(R, valeur) * 100}%"></span></span>
    <span class={['vers', { rien: vers.length === 0 }]}>
      <Icone nom="fleche" taille={10} /><span>{liste}</span>
    </span>
  </div>
  {#if manette.ouverte}
    <div class="saisie">
      <Saisie
        r={R}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) corps?.focus();
        }}
      />
    </div>
  {/if}
</div>

<style>
  .macro {
    position: relative;
    flex: 0 1 120px;
    min-width: 0;
    touch-action: none;
  }
  .corps {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 11px;
    border-radius: 9px;
    cursor: pointer;
  }
  .corps:hover {
    background: color-mix(in srgb, var(--releve) 45%, transparent);
  }
  .corps:focus-visible {
    outline: none;
  }
  .tenu .corps {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  /* Une source en main ne se lie pas à une macro. */
  .sourd {
    opacity: 0.4;
  }
  .tete {
    display: flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }
  .numero {
    font-size: 10px;
    font-weight: 700;
    color: var(--discret);
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11px;
    font-weight: 560;
    color: var(--second);
  }
  .ligne {
    display: flex;
    align-items: baseline;
    height: 20px;
  }
  .valeur {
    font-size: 15px;
    font-weight: 640;
    color: var(--texte);
  }
  .unite {
    margin-left: 3px;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .jauge {
    position: relative;
    height: 3px;
    margin-top: 4px;
    border-radius: 2px;
    background: var(--creux);
  }
  .jauge span {
    display: block;
    height: 3px;
    border-radius: 2px;
    background: var(--piste);
  }
  .vers {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    font-weight: 560;
    white-space: nowrap;
    color: var(--citron);
  }
  .vers span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rien {
    color: var(--discret);
  }
  .saisie {
    position: absolute;
    left: 7px;
    right: 7px;
    top: 21px;
    height: 23px;
  }
</style>
