<script lang="ts">
  // Une scène (lance() des maquettes) : la toucher la lance. Celle qui joue est verte et avance ; celle qui suit porte
  // « ensuite » et un cadre citron ; lancée à la main, son bouton devient une croix : la toucher encore l'annule. Sa
  // durée se choisit par quatre mesures. « ··· » (sur celle qui joue et celle qu'on survole, S214), ou un clic droit :
  // la nommer, la doubler, la déplacer, la retirer. Une place vide en ajoute une.
  import { auMorceau } from '../../../../../modele';
  import { Icone, Menu } from '../../../../composants/grille';
  import { atelier } from '../../../../etat/atelier.svelte';
  import { live, mesuresDe } from '../../../../etat/live.svelte';
  import { JOUER } from '../../../../textes/jouer';
  import Points from '../../pistes/Points.svelte';
  import { dureesProposees } from './colonnes';
  import {
    ajouterUneScene,
    deplacerLaScene,
    doublerLaScene,
    nombreDeScenes,
    nomDeScene,
    nommerLaScene,
    retirerLaScene,
  } from './gestes';
  import { SCENES_A_L_ECRAN } from '../../../../etendue';

  interface Props {
    rang: number;
    existe: boolean;
    largeur?: number;
    hauteur?: number;
  }
  let { rang, existe, largeur = 228, hauteur = 40 }: Props = $props();

  const T = JOUER.scenes;
  const moment = $derived(live.moment);
  const joue = $derived(moment.quoi !== 'arret' && moment.scene === rang);
  const suit = $derived(moment.quoi !== 'arret' && moment.suivante === rang);
  const demandee = $derived(suit && moment.demandee);
  const nom = $derived(nomDeScene(rang));
  const mesures = $derived(mesuresDe(atelier.projet, rang));
  const durees = $derived(dureesProposees(mesures));

  let ligne: HTMLElement | undefined = $state();
  let ouvert = $state<{ quoi: 'duree' | 'actions'; ancre: HTMLElement } | null>(null);
  let seNomme = $state(false);
  const A = T.actions;
  const actions = $derived.by(() => {
    const n = nombreDeScenes();
    return [
      { texte: A.nommer, faire: () => (seNomme = true) },
      ...(n < SCENES_A_L_ECRAN ? [{ texte: A.doubler, faire: () => doublerLaScene(rang) }] : []),
      ...(rang > 0 ? [{ texte: A.avancer, faire: () => deplacerLaScene(rang, rang - 1) }] : []),
      ...(rang < n - 1 ? [{ texte: A.reculer, faire: () => deplacerLaScene(rang, rang + 1) }] : []),
      ...(n > 1 ? [{ texte: A.retirer, faire: () => retirerLaScene(rang) }] : []),
    ];
  });

  function ouvrir(quoi: 'duree' | 'actions', ancre: EventTarget | null | undefined): void {
    if (ancre instanceof HTMLElement) ouvert = { quoi, ancre };
  }
  function nommer(texte: string | null): void {
    if (!seNomme) return;
    seNomme = false;
    if (texte !== null) nommerLaScene(rang, texte);
  }
</script>

{#if existe}
  <div
    class={['scene', { joue, suit, serree: largeur < 215 }]}
    role="presentation"
    data-scene={rang}
    style:width="{largeur}px"
    style:height="{hauteur}px"
    bind:this={ligne}
    oncontextmenu={(e) => {
      e.preventDefault();
      ouvrir('actions', ligne);
    }}
  >
    <button
      type="button"
      class="lancer"
      aria-label={demandee ? T.annuler(rang + 1, nom) : T.lancer(rang + 1, nom)}
      aria-pressed={joue || suit}
      onclick={() => atelier.lancerScene(rang)}
    ></button>
    <span class={['rond', { demandee }]}><Icone nom={demandee ? 'croix' : 'lecture'} taille={12} /></span>
    <span class="rang">{rang + 1}</span>
    {#if seNomme}
      <input
        type="text"
        value={nom}
        aria-label={T.nomDeLaScene}
        maxlength="80"
        autocomplete="off"
        spellcheck="false"
        onkeydown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') nommer(e.currentTarget.value);
          else if (e.key === 'Escape') nommer(null);
        }}
        onblur={(e) => nommer(e.currentTarget.value)}
        {@attach (champ) => {
          champ.focus();
          champ.select();
        }}
      />
    {:else}
      <span class="nom">{nom}</span>
    {/if}
    <span class="ressort"></span>
    {#if suit}<span class="ensuite">{T.ensuite}</span>{/if}
    <span class="plus">
      <Points
        etiquette={T.menu(rang + 1, nom)}
        aide="bande-scene"
        popup="listbox"
        ouvert={ouvert?.quoi === 'actions'}
        onclick={(e) => ouvrir('actions', e.currentTarget)}
      />
    </span>
    <button
      type="button"
      class="duree"
      aria-label={T.duree(rang + 1, nom)}
      aria-haspopup="listbox"
      onclick={(e) => ouvrir('duree', e.currentTarget)}
    >
      {T.mesures(mesures)}
    </button>
    {#if joue}
      <span class="avance"><span style:width="{(moment.avance * 100).toFixed(1)}%"></span></span>
    {/if}
  </div>
{:else}
  <button
    type="button"
    class="neuve"
    aria-label={T.ajouter}
    style:width="{largeur}px"
    style:height="{hauteur}px"
    onclick={ajouterUneScene}
  >
    <Icone nom="plus" taille={14} /><span>{T.neuve}</span>
  </button>
{/if}

{#if ouvert?.quoi === 'duree'}
  <Menu
    etiquette={T.duree(rang + 1, nom)}
    options={durees.map(T.dureeEnMesures)}
    choisi={durees.indexOf(mesures)}
    ancre={ouvert.ancre}
    choisir={(k) => atelier.regler(auMorceau('scene.cycle', rang), durees[k] ?? mesures)}
    fermer={() => (ouvert = null)}
  />
{:else if ouvert !== null}
  <Menu
    etiquette={T.menu(rang + 1, nom)}
    options={actions.map((a) => a.texte)}
    choisi={-1}
    ancre={ouvert.ancre}
    choisir={(k) => actions[k]?.faire()}
    fermer={() => (ouvert = null)}
  />
{/if}

<style>
  .scene {
    position: relative;
    box-sizing: border-box;
    flex: none;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 12px 0 8px;
    border-radius: 10px;
    background: var(--panneau);
    white-space: nowrap;
  }
  /* Dans une petite fenêtre : la place va au nom. */
  .serree {
    gap: 6px;
    padding-right: 10px;
  }
  .serree .nom {
    font-size: 13px;
  }
  .scene:has(.lancer:hover) {
    background: var(--releve);
  }
  .scene.joue {
    background: color-mix(in srgb, var(--vert) 30%, var(--panneau));
  }
  .scene.suit {
    box-shadow: inset 0 0 0 1.5px var(--citron);
  }
  .lancer {
    position: absolute;
    inset: 0;
    border-radius: 10px;
  }
  /* Ce qui se lit laisse passer le clic : toute la rangée lance. */
  .rond,
  .rang,
  .nom,
  .ensuite,
  .avance {
    position: relative;
    pointer-events: none;
  }
  .rond {
    width: 24px;
    height: 24px;
    flex: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--releve);
    color: var(--second);
  }
  .joue .rond {
    background: var(--vert);
    color: var(--encre);
  }
  .rond.demandee {
    background: var(--citron);
    color: var(--encre);
  }
  .rang {
    font-size: 11px;
    font-weight: 650;
    color: var(--legende);
  }
  .nom {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    font-weight: 680;
    color: var(--blanc);
  }
  input {
    position: relative;
    min-width: 0;
    width: 100%;
    height: 24px;
    box-sizing: border-box;
    padding: 0 6px;
    border: 0;
    border-radius: 6px;
    outline: 1.5px solid var(--citron);
    background: var(--ecran);
    color: var(--blanc);
    font: inherit;
    font-size: 14px;
    font-weight: 680;
  }
  .ressort {
    flex: 1;
    margin-left: -9px;
  }
  .ensuite {
    font-size: 11px;
    font-weight: 650;
    color: var(--citron);
  }
  .duree {
    position: relative;
    font-size: 12px;
    font-weight: 550;
    color: var(--legende);
  }
  .joue .duree {
    color: var(--second);
  }
  .duree:hover {
    color: var(--blanc);
  }
  /* Elle n'est là que si l'on vient (au survol, au clavier), ou sur la scène qui joue. */
  .plus {
    position: relative;
    display: flex;
    width: 0;
    margin-left: -9px;
    overflow: hidden;
    opacity: 0;
    border-radius: 6px;
  }
  .scene:hover .plus,
  .scene.joue .plus,
  .plus:focus-within,
  .plus:has(:global([aria-expanded='true'])) {
    width: 22px;
    margin-left: -4px;
    margin-right: -4px;
    opacity: 1;
  }
  /* Serrée, elle n'a pas d'écart à leur céder : ils ne touchent pas la durée. */
  .serree:hover .plus,
  .serree.joue .plus,
  .serree .plus:focus-within {
    margin-right: 0;
  }
  .avance {
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: 4px;
    height: 3px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--vert) 12%, var(--panneau));
  }
  .avance span {
    display: block;
    height: 3px;
    border-radius: 2px;
    background: var(--vert);
  }
  .neuve {
    box-sizing: border-box;
    flex: none;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 12px;
    border-radius: 10px;
    box-shadow: inset 0 0 0 1px var(--filet);
    color: var(--discret);
    font-size: 13px;
    font-weight: 560;
  }
  .neuve:hover {
    background: var(--panneau);
    color: var(--texte);
  }
</style>
