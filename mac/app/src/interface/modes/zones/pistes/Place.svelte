<script lang="ts">
  // Une piste dans sa place (place() d'outils/maquettes_compo.py) : son numéro, son nom, son son, son motif en petit et
  // la lecture ; M et S ; ce que règle son fader, et son niveau. Toute la place se touche : en Compo un clic choisit la
  // piste, en Live il la coupe. Un clic droit ouvre son menu, la glisser la déplace (Zone.svelte mène le geste).
  import { BoutonMS, enTeinte, FaderDePlace, Numero } from '../../../composants/grille';
  import { atelier } from '../../../etat/atelier.svelte';
  import { lieux } from '../../../etat/lieux.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { nomDuSon } from '../../../etat/vues';
  import { miniatureDe, TOUR } from '../../../ecrans/morceau/boucle';
  import { lecture } from '../../../ecrans/morceau/lecture.svelte';
  import { CADRE } from '../../../textes/cadre';
  import { COMPO_PISTES as T } from '../../../textes/compo-pistes';
  import { MODES_TEXTES } from '../../../textes/modes';
  import { memesChamps, pose } from '../grille/pose.svelte';
  import { bande } from './bande.svelte';
  import type { Disposition } from './geometrie';
  import { couper, estCoupee, estSeule, isoler } from './gestes';
  import Motif from './Motif.svelte';
  import Niveau from './Niveau.svelte';
  import Points from './Points.svelte';
  import { SIMPLE_BANDE } from '../../../textes/simple-bande';

  interface Props {
    tranche: number;
    place: number;
    d: Disposition;
    /** L'appui qui commence peut-être un glissé, et les touches qui mènent d'une place à l'autre. */
    prendre: (e: PointerEvent) => void;
    toucher: (e: KeyboardEvent) => void;
    /** Vient de se glisser : ce clic n'en est pas un. */
    glissee: () => boolean;
  }
  let { tranche, place, d, prendre, toucher, glissee }: Props = $props();

  /** Ce que montre la place, relu à chaque changement du projet et redit seulement s'il dit autre chose : une note posée
   * dans la grille ne réveille que le motif de sa piste, et rien des autres (../grille/pose.svelte.ts). */
  const vue = pose(() => {
    const fader = bande.fader(place);
    const macro = fader?.macro ?? null;
    const teinte = atelier.teinteDe(tranche) ?? 'rose';
    return {
      nom: atelier.nomDe(tranche),
      teinte,
      coupee: estCoupee(tranche),
      seule: estSeule(tranche),
      eteinte: bande.entendues[tranche] !== true,
      // Ce que la scène fait de la piste contre son bouton M.
      parLaScene: atelier.joue ? atelier.parLaScene(tranche) : null,
      macro,
      sousLeNom: macro ?? nomDuSon(atelier.projet, tranche),
      // Une macro est à la piste choisie, pas à celle de la place : son fader prend sa teinte.
      teinteDuFader: macro === null ? teinte : (atelier.teinteDe(atelier.piste) ?? 'rose'),
      valeur: fader?.valeur ?? 0,
      texte: fader?.texte ?? '',
      etiquette: fader?.etiquette ?? '',
      // L'adresse, en trois : un objet neuf à chaque fois ne serait jamais le même.
      id: fader?.adresse.id ?? null,
      a: fader?.adresse.tranche ?? 0,
      rang: fader?.adresse.rang ?? 0,
    };
  }, memesChamps);
  const v = $derived(vue.v);
  /** À part : une note posée ne change que lui. */
  const mini = pose(() => miniatureDe(atelier.projet, tranche));
  const enLive = $derived(modes.mode === 'live');
  const choisie = $derived(tranche === atelier.piste);
  // Pendant l'écoute d'un projet de la carte, la lecture n'est pas celle du nôtre.
  const pas = $derived(
    lecture.joue && atelier.ecoute === null ? Math.floor(Math.max(lecture.position?.pas_morceau ?? 0, 0)) % TOUR : null,
  );
  const tenu = $derived(bande.tenus.includes(place - 1));
  let surLeFader = $state(false);
  let reglant = $state(false);
  /** Dans une place serrée, la valeur ne se lit que pendant qu'on s'en sert : à la place du son. */
  const montreLaValeur = $derived(d.serree && (surLeFader || reglant || tenu));

  /** Sur macOS, le clic droit se dit à l'appui : ouvert aussitôt, le menu se refermerait au lever, pris pour un clic
   * ailleurs. On attend donc que le bouton se lève. */
  function ouvrirLeMenu(e: MouseEvent): void {
    e.preventDefault();
    const ouvrir = (): void => {
      bande.menu = tranche;
    };
    if (e.buttons === 0) ouvrir();
    else window.addEventListener('pointerup', () => setTimeout(ouvrir), { once: true });
  }
  function cliquer(): void {
    if (glissee()) return;
    if (enLive) couper(tranche);
    else lieux.choisirPiste(tranche);
  }
</script>

{#snippet points()}
  <Points
    etiquette={SIMPLE_BANDE.menuDe(v.nom)}
    aide="bande-menu"
    ouvert={bande.menu === tranche}
    onclick={() => (bande.menu = tranche)}
  />
{/snippet}

<div
  class={['place', { choisie, serree: d.serree, menu: bande.menu === tranche }]}
  data-place={place}
  data-tranche={tranche}
  style={enTeinte(v.teinte)}
  style:width="{d.largeur}px"
  style:height="{d.hauteur}px"
  title={v.parLaScene === null ? undefined : CADRE.pistes.parLaScene[v.parLaScene]}
>
  <button
    type="button"
    class="choisir"
    data-arrivee={choisie || undefined}
    aria-label={enLive ? T.couper(v.nom) : T.choisir(v.nom)}
    aria-pressed={enLive ? v.coupee : choisie}
    aria-haspopup="menu"
    onclick={cliquer}
    oncontextmenu={ouvrirLeMenu}
    onpointerdown={prendre}
    onkeydown={toucher}
  ></button>
  <div class="gauche" style:width="{d.motif[0]}px">
    <div class="tete">
      <span class="nom"><Numero n={place} eteint={v.eteinte} /><b class={{ eteinte: v.eteinte }}>{v.nom}</b></span>
      <span class="sous">
        <span class={['son', { eteinte: v.eteinte, macro: v.macro !== null }]} style={enTeinte(v.teinteDuFader)}>
          {montreLaValeur ? v.texte : v.sousLeNom}
        </span>
        <!-- Au bout de la ligne du son, jamais de celle du nom : serrée, il le couperait. La valeur du fader, qui
             prend alors cette ligne, l'efface le temps qu'on la lise. -->
        {#if choisie && !montreLaValeur}{@render points()}{/if}
      </span>
      <span class="trait"></span>
      <Motif mini={mini.v} largeur={d.motif[0]} hauteur={d.motif[1]} {choisie} eteinte={v.eteinte} lecture={pas} />
    </div>
    <div class="bas">
      <BoutonMS
        sorte="couper"
        lettre={MODES_TEXTES.couper}
        etiquette={T.couper(v.nom)}
        actif={v.coupee}
        onclick={() => couper(tranche)}
      />
      <BoutonMS
        sorte="seule"
        lettre={MODES_TEXTES.seule}
        etiquette={T.seule(v.nom)}
        actif={v.seule}
        onclick={() => isoler(tranche)}
      />
      <span class="ressort"></span>
      {#if !d.serree}<span class={['valeur', { eteinte: v.eteinte }]}>{v.texte}</span>{/if}
    </div>
  </div>
  {#if v.id !== null}
    {const id = $derived(v.id)}
    <div
      class="fader"
      style={enTeinte(v.teinteDuFader)}
      role="presentation"
      onpointerenter={() => (surLeFader = true)}
      onpointerleave={() => (surLeFader = false)}
      onfocusin={() => (reglant = true)}
      onfocusout={() => (reglant = false)}
    >
      <FaderDePlace
        {id}
        valeur={v.valeur}
        etiquette={v.etiquette}
        hauteur={d.fader}
        eteint={v.eteinte && v.macro === null}
        {tenu}
        changer={(valeur, geste) => atelier.regler({ tranche: v.a, rang: v.rang, id }, valeur, geste)}
      />
      <!-- Une macro n'a pas de niveau : celui de la piste, à côté d'elle, tromperait. -->
      {#if v.macro === null}<Niveau {tranche} hauteur={d.fader} eteint={v.eteinte} />{/if}
    </div>
  {/if}
</div>

<style>
  .place {
    position: relative;
    box-sizing: border-box;
    flex: none;
    padding: 10px 8px 10px 10px;
    display: flex;
    gap: 8px;
    border-radius: 12px;
    background: var(--panneau);
    /* Un bloc à part, que Chromium garde dessiné tant que rien n'y change (../grille/Pads.svelte). */
    contain: layout;
  }
  .place:hover:not(.choisie),
  .menu:not(.choisie) {
    background: color-mix(in srgb, var(--releve) 55%, var(--panneau));
  }
  .choisie {
    background: var(--releve);
    box-shadow: inset 0 0 0 1px var(--bord);
  }
  .choisie::before {
    content: '';
    position: absolute;
    left: 12px;
    right: 12px;
    top: 0;
    height: 3px;
    border-radius: 0 0 3px 3px;
    background: var(--piste);
  }
  /* Toute la place se touche ; ce qui se règle est posé dessus. */
  .choisir {
    position: absolute;
    inset: 0;
    border-radius: 12px;
    touch-action: none;
  }
  .gauche {
    position: relative;
    flex: none;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    pointer-events: none;
  }
  .gauche :global(button) {
    pointer-events: auto;
  }
  .tete {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 7px;
    max-width: 100%;
  }
  b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 620;
    color: var(--texte);
    white-space: nowrap;
  }
  .choisie b {
    font-weight: 720;
    color: var(--blanc);
  }
  .choisie b.eteinte,
  b.eteinte {
    color: var(--discret);
  }
  /* La ligne du son garde sa hauteur : le bouton « ··· », plus haut qu'elle, déborde sans la pousser. */
  .sous {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    height: 13px;
  }
  .son {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 11px;
    font-weight: 500;
    line-height: 13px;
    color: var(--legende);
    white-space: nowrap;
  }
  .son.macro {
    color: color-mix(in srgb, var(--blanc) 35%, var(--piste));
  }
  .son.eteinte:not(.macro) {
    color: var(--discret);
  }
  .trait {
    height: 1px;
  }
  .bas {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .ressort {
    flex: 1;
  }
  .valeur {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--legende);
    white-space: nowrap;
  }
  .valeur.eteinte {
    color: var(--discret);
  }
  .fader {
    position: relative;
    flex: none;
    align-self: flex-end;
    display: flex;
    gap: 3px;
  }
  /* Dans une petite fenêtre, le nom passe au-dessus du fader. */
  .serree .nom {
    max-width: none;
    width: calc(100% + 35px);
    gap: 6px;
  }
</style>
