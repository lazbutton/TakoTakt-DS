<script lang="ts">
  // Une macro : elle fait bouger le son, donc citron. Les gestes d'une cellule.
  import { ecrire, FINE, reglage, versNorme } from '../../gen/registre';
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import type { Changer } from './gestes';
  import Jauge from './Jauge.svelte';
  import { Manette } from './manette.svelte';
  import Saisie from './Saisie.svelte';

  interface Props {
    /** De 1 à 8. */
    numero: number;
    nom: string;
    valeur: number;
    changer: Changer;
    prendre?: (() => void) | undefined;
    /** Ce qu'on lit à la place de son nom, tant qu'elle attend un bouton d'un clavier MIDI. */
    attend?: string | undefined;
    /** Le bouton qui la mène : son numéro s'allume, sa bulle le dit. */
    lien?: string | undefined;
    /** Un clic droit. */
    menu?: ((ancre: HTMLElement) => void) | undefined;
  }
  let { numero, nom, valeur, changer, prendre, attend, lien, menu }: Props = $props();

  const r = reglage('macro.valeur');
  const ecrit = $derived(ecrire(r, valeur));
  const manette = new Manette(() => ({
    id: 'macro.valeur',
    valeur,
    changer,
    prendre,
    nom: TEXTES_COMPOSANTS.macro(numero, nom),
  }));
  let plaque: HTMLElement | undefined = $state();
</script>

<div
  class="macro"
  role="presentation"
  title={lien}
  {...manette.focus}
  oncontextmenu={menu &&
    ((e) => {
      e.preventDefault();
      if (plaque) menu(plaque);
    })}
>
  <div
    class={['plaque', { tenue: manette.prise, attend: attend !== undefined }]}
    bind:this={plaque}
    {...manette.attributs}
    {...manette.evenements}
  >
    <span class="tete">
      <span class="nom">{attend ?? nom}</span><span class={['numero', { liee: lien !== undefined }]}>{numero}</span>
    </span>
    <span class="bas">
      <span class="valeur">{ecrit.texte}<span class="unite">{FINE}{ecrit.unite}</span></span>
      <Jauge place={versNorme(r, valeur)} />
    </span>
  </div>
  {#if manette.ouverte}
    <div class="saisie">
      <Saisie
        {r}
        {valeur}
        poser={manette.poser}
        fermer={(rendre) => {
          manette.ouverte = false;
          if (rendre) plaque?.focus();
        }}
      />
    </div>
  {/if}
</div>

<style>
  .macro {
    --piste: var(--citron);
    position: relative;
    display: flex;
    min-width: 0;
    touch-action: none;
  }
  .plaque {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 8px 10px 10px;
    border-radius: 8px;
    background: var(--panneau);
    box-shadow: inset 0 1px 0 var(--filet);
    cursor: pointer;
  }
  .plaque:hover {
    background: color-mix(in srgb, var(--releve) 50%, var(--panneau));
  }
  .plaque.tenue {
    background: var(--releve);
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  .plaque.attend {
    box-shadow: inset 0 0 0 1.5px var(--citron);
  }
  .attend .nom,
  .numero.liee {
    color: var(--citron);
  }
  .plaque:focus-visible {
    outline: none;
  }
  .tete {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 4px;
    white-space: nowrap;
  }
  .nom {
    font-size: 12px;
    font-weight: 600;
    color: var(--second);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .numero {
    font-size: 11px;
    font-weight: 600;
    color: var(--discret);
  }
  .bas {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .valeur {
    font-size: 15px;
    line-height: 17px;
    font-weight: 640;
    color: var(--texte);
  }
  .unite {
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .saisie {
    position: absolute;
    left: 7px;
    right: 7px;
    bottom: 20px;
    height: 23px;
  }
</style>
