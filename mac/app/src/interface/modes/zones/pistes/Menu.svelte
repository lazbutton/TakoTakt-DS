<script lang="ts">
  // Le menu d'une place (menu_piste() d'outils/maquettes_compo.py) : renommer, teinter, dupliquer, déplacer, vider,
  // retirer. Un popover du navigateur : un clic ailleurs le ferme. Il s'ouvre sur le nom, déjà choisi : on tape, Entrée
  // garde, Échap renonce. Teinter et déplacer le laissent ouvert, au-dessus de la place où est maintenant la piste.
  import { onDestroy, untrack } from 'svelte';

  import { enTeinte, Icone, Numero, type NomIcone } from '../../../composants/grille';
  import { ligneParTouche } from '../../../composants/gestes';
  import { atelier } from '../../../etat/atelier.svelte';
  import { modes } from '../../../etat/modes.svelte';
  import { BATTERIE, TEINTES_DE_PISTE } from '../../../../modele';
  import { COMPO_PISTES } from '../../../textes/compo-pistes';
  import Bec from './Bec.svelte';
  import { bulleSur } from './geometrie';
  import { deplacer, dupliquer, nommer, retirer, seDuplique, teinter, vider } from './gestes';

  let { tranche, fermer }: { tranche: number; fermer: () => void } = $props();

  const T = COMPO_PISTES.menu;
  const LARGEUR = 252;

  const place = $derived(atelier.placeDe(tranche) ?? 1);
  const combien = $derived(atelier.places.length);
  const bulle = $derived(bulleSur(modes.taille, place, LARGEUR));
  const teinte = $derived(atelier.teinteDe(tranche) ?? 'rose');
  const copiable = $derived(seDuplique(atelier.projet, tranche));

  let boite: HTMLElement | undefined = $state();
  let texte = $state(untrack(() => atelier.nomDe(tranche)));
  let renonce = false;

  /** Garde le nom tapé ; vide, la piste reprend celui de sa sorte. */
  function garder(): void {
    if (renonce || atelier.placeDe(tranche) === null) return;
    nommer(tranche, texte);
    texte = atelier.nomDe(tranche);
  }
  // Fermé d'un clic ailleurs, le menu garde ce qu'on a tapé.
  onDestroy(garder);

  interface Entree {
    readonly cle: string;
    readonly icone: NomIcone;
    readonly nom: string;
    readonly droite?: string;
    readonly grise?: boolean;
    readonly pourquoi?: string | undefined;
    readonly rouge?: boolean;
    /** Le menu reste ouvert. */
    readonly reste?: boolean;
    readonly faire: () => void;
  }
  const entrees = $derived<readonly (readonly Entree[])[]>([
    [
      {
        cle: 'dupliquer',
        icone: 'copier',
        nom: T.dupliquer,
        droite: copiable ? T.vers(combien + 1) : '',
        grise: !copiable,
        pourquoi: copiable
          ? undefined
          : tranche === BATTERIE
            ? COMPO_PISTES.uneBatterie
            : combien === 8
              ? COMPO_PISTES.plusDePlace
              : COMPO_PISTES.plusDInstrument,
        faire: () => dupliquer(tranche),
      },
      {
        cle: 'gauche',
        icone: 'gauche',
        nom: T.aGauche,
        grise: place === 1,
        reste: true,
        faire: () => deplacer(tranche, place - 1),
      },
      {
        cle: 'droite',
        icone: 'droite',
        nom: T.aDroite,
        grise: place === combien,
        reste: true,
        faire: () => deplacer(tranche, place + 1),
      },
    ],
    [
      { cle: 'vider', icone: 'croix', nom: T.vider, faire: () => vider(tranche) },
      { cle: 'retirer', icone: 'corbeille', nom: T.retirer, rouge: true, faire: () => retirer(tranche) },
    ],
  ]);

  /** Le nom ne prend le focus qu'une fois le menu montré : il n'est pas là avant. */
  function ouvrir(el: HTMLElement): void {
    el.showPopover();
    const champ = el.querySelector('input');
    champ?.focus();
    champ?.select();
  }
  function choisir(e: Entree): void {
    garder();
    // Ce qui suit peut retirer la piste, ou en choisir une autre : le nom est déjà gardé.
    renonce = e.reste !== true;
    e.faire();
    if (e.reste !== true) fermer();
  }

  function touche(e: KeyboardEvent): void {
    // Rien de ce qu'on tape ici ne va à la fenêtre : ni la lecture, ni les notes, ni Tab.
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.altKey || boite === undefined) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      renonce = true;
      fermer();
      return;
    }
    const dansLeNom = e.target instanceof HTMLInputElement;
    if (e.key === 'Enter' && dansLeNom) {
      e.preventDefault();
      garder();
      fermer();
      return;
    }
    // Les flèches parcourent le nom, les teintes, les gestes ; de côté, dans le nom, elles restent au texte.
    if (dansLeNom && e.key !== 'ArrowDown') return;
    const arrets = [...boite.querySelectorAll<HTMLElement>('input, button:not(:disabled)')];
    const ici = arrets.findIndex((x) => x === e.target);
    const vertical = { ArrowRight: 'ArrowDown', ArrowLeft: 'ArrowUp' }[e.key] ?? e.key;
    const rang = ligneParTouche(ici, arrets.length, vertical);
    if (rang === null) return;
    e.preventDefault();
    arrets[rang]?.focus();
  }
</script>

<div
  class="menu"
  popover="auto"
  role="dialog"
  tabindex="-1"
  aria-label={T.nom(atelier.nomDe(tranche))}
  data-menu-de-piste={tranche}
  style={enTeinte(teinte)}
  style:width="{LARGEUR}px"
  style:left="{bulle.gauche}px"
  style:bottom="calc(100% - {bulle.fin}px)"
  bind:this={boite}
  onkeydown={touche}
  ontoggle={(e) => {
    if (e.newState === 'closed') fermer();
  }}
  {@attach ouvrir}
>
  <label class="nom">
    <Numero n={place} />
    <input
      type="text"
      bind:value={texte}
      aria-label={T.renommer}
      autocomplete="off"
      spellcheck="false"
      onblur={garder}
    />
  </label>
  <div class="teintes" role="radiogroup" aria-label={T.teintes}>
    {#each TEINTES_DE_PISTE as c (c)}
      <button
        type="button"
        role="radio"
        aria-checked={c === teinte}
        aria-label={T.teinte[c]}
        title={T.teinte[c]}
        class={{ sienne: c === teinte }}
        style={enTeinte(c)}
        onclick={() => teinter(tranche, c)}
      ></button>
    {/each}
  </div>
  {#each entrees as groupe, g (g)}
    <span class="filet"></span>
    {#each groupe as e (e.cle)}
      <button
        type="button"
        class={['entree', { rouge: e.rouge }]}
        disabled={e.grise}
        title={e.pourquoi}
        onclick={() => choisir(e)}
      >
        <Icone nom={e.icone} taille={15} /><span>{e.nom}</span>
        {#if e.droite}<span class="droite">{e.droite}</span>{/if}
      </button>
    {/each}
  {/each}
  <Bec x={bulle.bec} />
</div>

<style>
  .menu {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 10px;
    box-sizing: border-box;
    border: 0;
    border-radius: 14px;
    overflow: visible;
    background: var(--survol);
    color: var(--texte);
    box-shadow:
      0 24px 60px color-mix(in srgb, var(--nuit) 60%, transparent),
      inset 0 0 0 1px var(--creux);
  }
  .menu:popover-open {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .menu:focus {
    outline: none;
  }
  .nom {
    height: 34px;
    flex: none;
    box-sizing: border-box;
    padding: 0 9px;
    display: flex;
    align-items: center;
    gap: 8px;
    border-radius: 9px;
    background: var(--ecran);
    box-shadow: inset 0 0 0 1px var(--bord);
  }
  .nom:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--blanc);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--blanc);
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    user-select: text;
    cursor: text;
  }
  input:focus,
  input:focus-visible {
    outline: none;
  }
  .teintes {
    display: flex;
    justify-content: space-between;
    padding: 8px 10px 4px;
  }
  .teintes button {
    width: 20px;
    height: 20px;
    flex: none;
    border-radius: 50%;
    background: var(--piste);
  }
  .teintes button:hover:not(.sienne) {
    outline: 2px solid var(--legende);
    outline-offset: 2px;
  }
  .teintes .sienne,
  .teintes button:focus-visible {
    outline: 2px solid var(--blanc);
    outline-offset: 2px;
  }
  .filet {
    height: 1px;
    flex: none;
    margin: 5px 2px;
    background: var(--creux);
  }
  .entree {
    height: 32px;
    flex: none;
    width: 100%;
    box-sizing: border-box;
    padding: 0 10px;
    display: flex;
    align-items: center;
    gap: 10px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
  }
  .entree :global(svg) {
    color: var(--second);
  }
  .entree:hover:not(:disabled),
  .entree:focus-visible {
    outline: none;
    background: var(--creux);
  }
  .entree:disabled,
  .entree:disabled :global(svg) {
    color: var(--discret);
  }
  .rouge,
  .rouge :global(svg) {
    color: var(--rouge);
  }
  .droite {
    margin-left: auto;
    font-size: 11.5px;
    color: var(--discret);
  }
</style>
