<script lang="ts">
  // La matrice (matrice() des maquettes) : une scène par rangée, une colonne par piste, puis par fût. Un pad allumé,
  // la colonne joue dans la scène ; un clic le dit ou l'enlève, et la scène qui joue le fait entendre tout de suite.
  // Dans la rangée qui joue, on voit ce qu'on entend : pleine lumière si la colonne sonne, plus sombre si elle est
  // coupée, un simple cadre si elle sonne sans que la scène la demande (écoutée seule).
  //
  // Les flèches vont de pad en pad, Entrée le bascule. Jouer complet s'en sert avec ses treize colonnes.
  import { NOMBRES } from '../../../../../gen/registre';
  import { BATTERIE } from '../../../../../modele';
  import { enTeinte, Icone, Pad, Repere, Voyant } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { futs } from '../../../../etat/futs.svelte';
  import { lieux } from '../../../../etat/lieux.svelte';
  import { live } from '../../../../etat/live.svelte';
  import { modes } from '../../../../etat/modes.svelte';
  import { JOUER } from '../../../../textes/jouer';
  import { joueDansLaScene, sousTitre, type Colonne } from './colonnes';
  import { basculerDansLaScene, estEntendue, nombreDeScenes, nomDeScene } from './gestes';
  import Scene from './Scene.svelte';
  import TeteScenes from './TeteScenes.svelte';

  interface Props {
    colonnes: readonly Colonne[];
    /** La largeur d'une colonne, celle des scènes, la hauteur d'une rangée. */
    largeur?: number;
    scenes?: number;
    hauteur?: number;
  }
  let { colonnes, largeur = 100, scenes = 228, hauteur = 40 }: Props = $props();

  const T = JOUER.matrice;
  const ECART = 8;
  const n = $derived(nombreDeScenes());
  const moment = $derived(live.moment);
  const joue = $derived(moment.quoi !== 'arret');
  const entendues = $derived(colonnes.map(estEntendue));
  /** Le premier fût : la batterie, fût par fût, est entourée. */
  const premierFut = $derived(colonnes.findIndex((c) => c.fut !== null));
  const rangees = Array.from({ length: NOMBRES.scenes }, (_, k) => k);
  const pas = $derived(largeur + ECART);

  /** La tête de la batterie ouvre ses scènes fût par fût (zones/scenes-futs, S323). */
  const parFut = (c: Colonne): boolean =>
    c.piste === BATTERIE && c.fut === null && modes.posees.includes('scenes-futs');
  function choisir(c: Colonne): void {
    lieux.choisirPiste(c.piste);
    if (parFut(c)) futs.scenes = true;
  }

  /** Le pad où entrent les touches. */
  let ici = $state({ scene: 0, colonne: 0 });
  let grille: HTMLElement | undefined = $state();
  const entree = $derived({ scene: Math.min(ici.scene, n - 1), colonne: Math.min(ici.colonne, colonnes.length - 1) });

  function touche(e: KeyboardEvent, scene: number, colonne: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const c = colonnes[colonne];
    if (e.key === 'Enter' && c !== undefined) {
      e.preventDefault();
      if (!e.repeat) basculerDansLaScene(c, scene);
      return;
    }
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (dx === 0 && dy === 0) return;
    e.preventDefault();
    const vers = [Math.min(Math.max(scene + dy, 0), n - 1), Math.min(Math.max(colonne + dx, 0), colonnes.length - 1)];
    const pad = grille?.querySelector(`[data-case="${vers.join('-')}"]`);
    if (pad instanceof HTMLElement) pad.focus();
  }
</script>

<div class="haut">
  {#if premierFut >= 0}
    <span
      class="groupe"
      style:left="{premierFut * pas - 4}px"
      style:width="{(colonnes.length - premierFut) * pas - ECART + 8}px"
    >
      <span class="mot">{T.parFut}</span>
    </span>
  {/if}
  <div class="tetes" style:gap="{ECART}px">
    {#each colonnes as c, i (c.rang)}
      <!-- Une macro se règle sur la piste choisie : c'est seulement là que le choix se montre. -->
      {const choisie = $derived(live.banque === 'macros' && c.fut === null && c.piste === atelier.piste)}
      <button
        type="button"
        class={['tete', { choisie, muette: entendues[i] === false }]}
        style={enTeinte(c.teinte)}
        style:width="{largeur}px"
        aria-label={T.choisir(c.nom)}
        aria-pressed={choisie}
        data-aide={parFut(c) ? 'futs-scenes-ouvrir' : undefined}
        onclick={() => choisir(c)}
      >
        <span class="nom">
          <Voyant allume={entendues[i] !== false} /><span>{c.nom}</span>
          {#if parFut(c)}<Icone nom="droite" taille={11} />{/if}
        </span>
        <span class="son">{sousTitre(atelier.projet, c)}</span>
      </button>
    {/each}
  </div>
  <TeteScenes {n} largeur={scenes} />
</div>

<div class="matrice" role="group" aria-label={T.nom} bind:this={grille}>
  {#each rangees as k (k)}
    <div class="rangee">
      {#if joue && k === moment.scene}<span class="bande"></span>{/if}
      <div class="pads" style:gap="{ECART}px">
        {#each colonnes as c, i (c.rang)}
          {#if k < n}
            {const allume = $derived(joueDansLaScene(atelier.projet, c, k))}
            {const enScene = $derived(joue && k === moment.scene)}
            <span class="case" style={enTeinte(c.teinte)}>
              <Pad
                garde
                {largeur}
                {hauteur}
                rayon={9}
                {allume}
                force={!enScene ? 0.5 : entendues[i] === true ? 1 : 0.15}
                fantome={enScene && !allume && entendues[i] === true && atelier.magasin.jouent !== null}
                etiquette={T.joue(c.nom, k + 1, nomDeScene(k))}
                data-case="{k}-{i}"
                tabindex={k === entree.scene && i === entree.colonne ? 0 : -1}
                onclick={() => basculerDansLaScene(c, k)}
                onfocus={() => (ici = { scene: k, colonne: i })}
                onkeydown={(e: KeyboardEvent) => touche(e, k, i)}
              />
            </span>
          {:else}
            <span class="vide" style:width="{largeur}px" style:height="{hauteur}px"></span>
          {/if}
        {/each}
      </div>
      <Scene rang={k} existe={k < n} largeur={scenes} {hauteur} />
    </div>
  {/each}
  {#if lieux.manettes.reperes && lieux.manettes.apc}
    <span class="repere" style:width="{colonnes.length * pas - ECART}px"><Repere texte={JOUER.manettes.pads} /></span>
  {/if}
</div>

<style>
  .haut {
    position: relative;
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 10px;
  }
  .groupe {
    position: absolute;
    top: -4px;
    height: 54px;
    border-radius: 12px;
    box-shadow: inset 0 0 0 1px var(--filet);
  }
  .mot {
    position: absolute;
    left: 114px;
    top: -7px;
    height: 14px;
    padding: 0 7px;
    display: flex;
    align-items: center;
    background: var(--facade);
    font-size: 10px;
    font-weight: 600;
    white-space: nowrap;
    color: var(--legende);
  }
  .tetes {
    display: flex;
  }
  .tete {
    position: relative;
    height: 46px;
    box-sizing: border-box;
    flex: none;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 3px;
    padding: 0 9px;
    border-radius: 10px;
    text-align: left;
    white-space: nowrap;
  }
  .tete:hover,
  .tete.choisie {
    background: var(--releve);
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 680;
    color: var(--blanc);
  }
  .muette .nom {
    color: var(--discret);
  }
  .son {
    padding-left: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11px;
    font-weight: 500;
    color: var(--legende);
  }
  .matrice {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .rangee {
    position: relative;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .bande {
    position: absolute;
    inset: -5px -6px;
    border-radius: 13px;
    background: color-mix(in srgb, var(--vert) 13%, var(--facade));
  }
  .pads {
    position: relative;
    display: flex;
  }
  .case {
    display: contents;
  }
  .vide {
    flex: none;
    border-radius: 9px;
    background: var(--ecran);
    opacity: 0.55;
  }
  .repere {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    pointer-events: none;
  }
</style>
