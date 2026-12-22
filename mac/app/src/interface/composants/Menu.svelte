<script lang="ts">
  // Une liste de choix qui s'ouvre sur ce qui l'appelle, au-dessus de tout (un popover du navigateur :
  // un clic ailleurs la ferme). Flèches, Début, Fin, la première lettre ; Entrée choisit, Échap ferme.
  import { TEXTES_COMPOSANTS } from '../textes/composants';
  import { choixParTouche } from './gestes';
  import Icone from './Icone.svelte';

  interface Props {
    etiquette?: string;
    options: readonly string[];
    choisi: number;
    /** Les rangs précédés d'un trait : le début d'un autre groupe. */
    traits?: readonly number[];
    ancre: HTMLElement;
    choisir: (rang: number) => void;
    fermer: (rendre: boolean) => void;
  }
  let {
    etiquette = TEXTES_COMPOSANTS.cellule.choisir(''),
    options,
    choisi,
    traits = [],
    ancre,
    choisir,
    fermer,
  }: Props = $props();

  let liste: HTMLElement | undefined = $state();
  let fini = false;

  function finir(rendre: boolean): void {
    if (fini) return;
    fini = true;
    fermer(rendre);
  }

  function aller(rang: number): void {
    const o = liste?.children[rang];
    if (o instanceof HTMLElement) o.focus();
  }

  /** Sous ce qui l'appelle, ou au-dessus s'il n'y a pas la place ; jamais hors de la fenêtre. */
  function placer(el: HTMLElement): void {
    const a = ancre.getBoundingClientRect();
    const dessous = innerHeight - a.bottom - 12;
    const dessus = a.top - 12;
    const enBas = dessous >= Math.min(el.scrollHeight, 200) || dessous >= dessus;
    el.style.minWidth = `${a.width}px`;
    el.style.maxHeight = `${Math.max(enBas ? dessous : dessus, 80)}px`;
    const m = el.getBoundingClientRect();
    el.style.left = `${Math.max(8, Math.min(a.left, innerWidth - m.width - 8))}px`;
    el.style.top = `${enBas ? a.bottom + 4 : a.top - 4 - m.height}px`;
  }

  function ouvrir(el: HTMLElement): void {
    el.showPopover();
    placer(el);
    aller(Math.max(choisi, 0));
  }

  function touche(e: KeyboardEvent, rang: number): void {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choisir(rang);
      finir(true);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      finir(true);
    } else {
      let vers = choixParTouche(rang, options.length, e.key);
      if (vers === null && e.key.length === 1) {
        // La lettre : le choix suivant qui commence par elle.
        const lettre = e.key.toLowerCase();
        const n = options.length;
        const pas = Array.from({ length: n }, (_, i) => (rang + 1 + i) % n).find((i) =>
          options[i]?.toLowerCase().startsWith(lettre),
        );
        vers = pas ?? null;
      }
      if (vers === null) return;
      e.preventDefault();
      aller(vers);
    }
  }
</script>

<div
  bind:this={liste}
  popover="auto"
  role="listbox"
  aria-label={etiquette}
  ontoggle={(e) => {
    if (e.newState === 'closed') finir(false);
  }}
  {@attach ouvrir}
>
  {#each options as option, i (i)}
    <button
      type="button"
      role="option"
      aria-selected={i === choisi}
      tabindex="-1"
      class={{ trait: traits.includes(i) }}
      onclick={() => {
        choisir(i);
        finir(true);
      }}
      onkeydown={(e) => touche(e, i)}
    >
      <span class="coche">
        {#if i === choisi}<Icone nom="coche" taille={12} epaisseur={2.2} />{/if}
      </span>{option}
    </button>
  {/each}
</div>

<style>
  div {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 5px;
    box-sizing: border-box;
    overflow-y: auto;
    border: 0;
    border-radius: 10px;
    background: var(--releve);
    color: var(--texte);
    box-shadow:
      inset 0 0 0 1px var(--creux),
      0 12px 32px var(--nuit);
  }
  button {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    height: 26px;
    padding: 0 12px 0 6px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 550;
    white-space: nowrap;
  }
  .trait {
    margin-top: 11px;
  }
  .trait::before {
    content: '';
    position: absolute;
    left: 6px;
    right: 6px;
    top: -6px;
    height: 1px;
    background: var(--creux);
  }
  button:hover {
    background: var(--survol);
  }
  button:focus,
  button:focus-visible {
    outline: none;
    background: color-mix(in srgb, var(--piste) 30%, var(--panneau));
    color: var(--blanc);
  }
  .coche {
    width: 12px;
    flex: none;
    color: var(--piste);
  }
</style>
