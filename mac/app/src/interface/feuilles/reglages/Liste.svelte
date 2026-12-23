<script lang="ts">
  // Un choix parmi des noms qu'on ne connaît pas d'avance (une carte son, un port) : une ligne chacun. On y entre par
  // Tab, on y va aux flèches, comme dans Segments.
  import { choixParTouche } from '../../composants/gestes';

  interface Ligne {
    readonly nom: string;
    readonly detail?: string;
  }
  interface Props {
    etiquette: string;
    lignes: readonly Ligne[];
    choisie: number;
    choisir: (rang: number) => void;
  }
  let { etiquette, lignes, choisie, choisir }: Props = $props();

  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const vers = choixParTouche(i, lignes.length, e.key);
    if (vers === null) return;
    e.preventDefault();
    choisir(vers);
    const b = e.currentTarget.parentElement?.children[vers];
    if (b instanceof HTMLElement) b.focus();
  }
</script>

<div class="liste" role="radiogroup" aria-label={etiquette}>
  {#each lignes as l, i (i)}
    <button
      type="button"
      role="radio"
      aria-checked={i === choisie}
      tabindex={i === choisie || (choisie < 0 && i === 0) ? 0 : -1}
      onclick={() => choisir(i)}
      onkeydown={(e) => touche(e, i)}
    >
      <span class="rond"></span>
      <span class="nom">{l.nom}</span>
      {#if l.detail}<span class="detail">{l.detail}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .liste {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 30px;
    padding: 0 10px;
    border-radius: 8px;
    text-align: left;
    color: var(--texte);
  }
  button:hover {
    background: var(--releve);
  }
  button[aria-checked='true'] {
    background: var(--survol);
    color: var(--blanc);
  }
  .rond {
    flex: none;
    box-sizing: border-box;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px var(--discret);
  }
  button[aria-checked='true'] .rond {
    box-shadow: inset 0 0 0 4px var(--blanc);
  }
  .nom {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 600;
  }
  .detail {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
</style>
