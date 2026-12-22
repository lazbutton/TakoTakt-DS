<script lang="ts">
  // Un emplacement vide : on y glisse un effet, ou on le choisit dans la liste.
  import { Icone, Menu } from '../../composants';
  import { EFFETS as T } from '../../textes/effets';
  import { EFFETS_DU_REGISTRE, FAMILLES } from './facade';

  interface Props {
    rang: number;
    choisir: (sorte: string) => void;
    /** On y glisse un effet. */
    vise: boolean;
  }
  let { rang, choisir, vise }: Props = $props();

  let ancre = $state<HTMLElement | null>(null);
  function fermer(rendre: boolean): void {
    const lieu = ancre;
    ancre = null;
    if (rendre) lieu?.focus();
  }
  /** Les traits du menu : le début de chaque famille, sauf la première. */
  const traits = FAMILLES.slice(1).map((f) => EFFETS_DU_REGISTRE.findIndex((m) => m.module === f.effets[0]?.module));
</script>

<button
  type="button"
  class={{ vise }}
  aria-label={T.choisir(rang + 1)}
  aria-haspopup="listbox"
  onclick={(e) => (ancre = e.currentTarget)}
>
  <span class="plus"><Icone nom="plus" taille={20} epaisseur={1.8} /></span>
  <span class="mot">{T.vide}</span>
</button>
{#if ancre}
  <Menu
    etiquette={T.choisir(rang + 1)}
    options={EFFETS_DU_REGISTRE.map((m) => m.nom)}
    choisi={-1}
    {traits}
    {ancre}
    choisir={(i) => choisir(EFFETS_DU_REGISTRE[i]?.module ?? '')}
    {fermer}
  />
{/if}

<style>
  button {
    flex: 1;
    min-height: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    overflow: hidden;
    border-radius: 11px;
    border: 1.5px dashed var(--creux);
  }
  button:hover,
  .vise {
    border-color: var(--piste);
  }
  .vise {
    background: color-mix(in srgb, var(--piste) 10%, var(--facade));
  }
  .plus {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--releve);
    color: var(--piste);
  }
  .mot {
    font-size: 13px;
    font-weight: 550;
    color: var(--legende);
  }
</style>
