<script lang="ts" module>
  export interface LigneListe {
    nom: string;
    /** À droite : un nombre, une date. */
    detail?: string | undefined;
  }
</script>

<script lang="ts">
  // Une liste où l'on choisit une ligne : les familles de sons. Les flèches choisissent.
  import { ligneParTouche } from './gestes';

  interface Props {
    lignes: readonly LigneListe[];
    choisie: number;
    choisir: (rang: number) => void;
    etiquette: string;
  }
  let { lignes, choisie, choisir, etiquette }: Props = $props();

  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }, i: number): void {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const vers = ligneParTouche(i, lignes.length, e.key);
    if (vers === null) return;
    e.preventDefault();
    choisir(vers);
    const b = e.currentTarget.parentElement?.children[vers];
    if (b instanceof HTMLElement) b.focus();
  }
</script>

<div role="listbox" aria-label={etiquette}>
  {#each lignes as l, i (l.nom)}
    <button
      type="button"
      role="option"
      aria-selected={i === choisie}
      tabindex={i === choisie || (choisie < 0 && i === 0) ? 0 : -1}
      class={{ ici: i === choisie }}
      onclick={() => choisir(i)}
      onkeydown={(e) => touche(e, i)}
    >
      <span class="nom">{l.nom}</span>{#if l.detail !== undefined}<span class="detail">{l.detail}</span>{/if}
    </button>
  {/each}
</div>

<style>
  div {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  button {
    height: 32px;
    flex: none;
    padding: 0 10px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    white-space: nowrap;
  }
  button:hover {
    background: var(--releve);
  }
  .ici,
  .ici:hover {
    background: color-mix(in srgb, var(--piste) 26%, var(--panneau));
  }
  .nom {
    font-size: 13px;
    font-weight: 550;
  }
  .ici .nom {
    font-weight: 620;
    color: var(--blanc);
  }
  .detail {
    font-size: 12px;
    font-weight: 500;
    color: var(--legende);
  }
  .ici .detail {
    color: var(--second);
  }
</style>
